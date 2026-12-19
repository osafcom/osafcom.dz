"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { findOrCreateClient } from "@/lib/clients";
import { db } from "@/lib/db";
import { CLIENT_TYPES, clients } from "@/lib/db/schema";
import { isUuid, oneOf, str } from "@/lib/forms";
import { normalizePhone } from "@/lib/text";

export async function addClient(form: FormData) {
  await requireUser();
  const company = str(form, "company", 160);
  const client = await findOrCreateClient(db, {
    name: str(form, "name", 160),
    company,
    type: company ? "company" : "individual",
    phone: str(form, "phone", 40),
    email: str(form, "email", 200),
  }, { complete: true });
  redirect(client ? `/admin/clients/${client.id}?flash=created` : "/admin/clients?flash=invalid");
}

export async function updateClient(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const name = str(form, "name", 160);
  if (!isUuid(id)) redirect("/admin/clients");
  if (!name) redirect(`/admin/clients/${id}?flash=invalid`);
  const phone = str(form, "phone", 40);
  const wilaya = Number(str(form, "wilaya"));
  await db
    .update(clients)
    .set({
      type: oneOf(form, "type", CLIENT_TYPES, "individual"),
      name,
      contactName: str(form, "contactName", 160),
      phone: normalizePhone(phone) ?? phone,
      email: str(form, "email", 200).toLowerCase(),
      address: str(form, "address", 300),
      commune: str(form, "commune", 120),
      wilaya: wilaya >= 1 && wilaya <= 69 ? wilaya : null,
      legalForm: str(form, "legalForm", 60),
      activity: str(form, "activity", 200),
      rc: str(form, "rc", 60),
      nif: str(form, "nif", 60),
      nis: str(form, "nis", 60),
      ai: str(form, "ai", 60),
      notes: str(form, "notes", 4000),
      updatedAt: new Date(),
    })
    .where(eq(clients.id, id));
  redirect(`/admin/clients/${id}?flash=saved`);
}
