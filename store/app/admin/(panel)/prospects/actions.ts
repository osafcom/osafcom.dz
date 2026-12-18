"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { DELIVERY_MODES, LEAD_STATUSES, leadActivities, leads } from "@/lib/db/schema";
import { amount, isUuid, isoDate, oneOf, str, uuidOrNull } from "@/lib/forms";
import { createLead } from "@/lib/leads";
import { LEAD_STATUS } from "@/lib/labels";
import { placeOrder } from "@/lib/orders";

export async function addLead(form: FormData) {
  await requireUser();
  const lead = await createLead({
    type: "manual",
    name: str(form, "name", 120),
    company: str(form, "company", 160),
    phone: str(form, "phone", 40),
    email: str(form, "email", 200),
    message: str(form, "message", 4000),
    source: str(form, "source", 40) || "prospection",
  });
  if (!lead) redirect("/admin/prospects?flash=invalid");
  const value = amount(form, "value");
  const projectId = uuidOrNull(form, "projectId");
  if (value !== null || projectId) await db.update(leads).set({ valueCents: value, projectId }).where(eq(leads.id, lead!.id));
  redirect(`/admin/prospects/${lead!.id}?flash=created`);
}

function leadId(form: FormData): string {
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/prospects");
  return id;
}

export async function updateLead(form: FormData) {
  const user = await requireUser();
  const id = leadId(form);
  const [current] = await db.select().from(leads).where(eq(leads.id, id));
  if (!current) redirect("/admin/prospects");
  const status = oneOf(form, "status", LEAD_STATUSES, current.status);
  await db
    .update(leads)
    .set({
      status,
      valueCents: amount(form, "value"),
      followUpOn: isoDate(form, "followUpOn"),
      assigneeId: uuidOrNull(form, "assigneeId"),
      projectId: uuidOrNull(form, "projectId"),
      lostReason: str(form, "lostReason", 300),
      updatedAt: new Date(),
    })
    .where(eq(leads.id, id));
  if (status !== current.status) {
    await db.insert(leadActivities).values({ leadId: id, userId: user.id, body: `${LEAD_STATUS[current.status].label} → ${LEAD_STATUS[status].label}` });
    revalidatePath("/admin", "layout"); // the sidebar counts new leads
  }
  redirect(`/admin/prospects/${id}?flash=saved`);
}

export async function addActivity(form: FormData) {
  const user = await requireUser();
  const id = leadId(form);
  const body = str(form, "body", 2000);
  if (body) {
    await db.insert(leadActivities).values({ leadId: id, userId: user.id, body });
    await db.update(leads).set({ updatedAt: new Date() }).where(eq(leads.id, id));
  }
  redirect(`/admin/prospects/${id}?flash=${body ? "created" : "invalid"}`);
}

/** Turns a quote request for catalogue items into an order, at today's prices. */
export async function convertToOrder(form: FormData) {
  const user = await requireUser();
  const id = leadId(form);
  const [lead] = await db.select().from(leads).where(eq(leads.id, id));
  if (!lead) redirect("/admin/prospects");
  const lines = lead.items.filter((i) => i.productId).map((i) => ({ productId: i.productId!, quantity: i.quantity }));
  if (!lines.length) redirect(`/admin/prospects/${id}?flash=noitems`);

  const result = await placeOrder(
    {
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      company: lead.company,
      wilaya: str(form, "wilaya"),
      commune: str(form, "commune", 120),
      deliveryMode: oneOf(form, "deliveryMode", DELIVERY_MODES, "home"),
      paymentMethod: "cod",
      idempotencyKey: `lead-${lead.id}`,
      lines,
    },
    { source: "admin" },
  );
  if (!result.ok) {
    const flash = result.error === "stock" || result.error === "gone" ? "stock" : "invalid";
    redirect(`/admin/prospects/${id}?flash=${flash}`);
  }
  await db.update(leads).set({ status: "won", updatedAt: new Date() }).where(eq(leads.id, id));
  await db.insert(leadActivities).values({ leadId: id, userId: user.id, body: `Commande ${result.reference} créée` });
  revalidatePath("/admin", "layout");
  redirect(`/admin/commandes/${result.id}?flash=created`);
}
