"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { consultations, offers, suppliers } from "@/lib/db/schema";
import { int, isUuid, str, uuidOrNull } from "@/lib/forms";
import { parseDZD } from "@/lib/money";

export async function createConsultation(form: FormData) {
  await requireUser();
  const title = str(form, "title", 200);
  const lines = str(form, "lines", 20_000)
    .split("\n")
    .map((row) => row.split(";").map((c) => c.trim()))
    .filter((c) => c[0])
    .map(([label, quantity, unit]) => ({ label: label.slice(0, 300), quantity: Number(String(quantity).replace(",", ".")) || 1, unit: (unit || "U").slice(0, 30) }));
  if (!title || !lines.length) redirect("/admin/consultations?flash=invalid");
  const [row] = await db.insert(consultations).values({ title, lines, marketId: uuidOrNull(form, "marketId") }).returning({ id: consultations.id });
  revalidatePath("/admin", "layout");
  redirect(`/admin/consultations/${row.id}?flash=created`);
}

export async function addOffer(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/consultations");
  const [consultation] = await db.select().from(consultations).where(eq(consultations.id, id));
  const supplierId = uuidOrNull(form, "supplierId");
  const [supplier] = supplierId ? await db.select().from(suppliers).where(eq(suppliers.id, supplierId)) : [];
  const supplierName = supplier?.name ?? str(form, "supplierName", 160);
  if (!consultation || !supplierName) redirect(`/admin/consultations/${id}?flash=invalid`);
  const prices = consultation!.lines.map((_, i) => parseDZD(str(form, `price${i}`)));
  await db.insert(offers).values({ consultationId: id, supplierId, supplierName, prices, deliveryDays: int(form, "deliveryDays", 0, 0, 3650) || null, notes: str(form, "notes", 1000) });
  revalidatePath("/admin", "layout");
  redirect(`/admin/consultations/${id}?flash=created`);
}

export async function chooseOffer(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const offerId = str(form, "offerId");
  if (isUuid(id) && isUuid(offerId)) {
    await db.update(offers).set({ chosen: false }).where(eq(offers.consultationId, id));
    await db.update(offers).set({ chosen: true }).where(and(eq(offers.id, offerId), eq(offers.consultationId, id)));
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/consultations/${id}?flash=saved`);
}
