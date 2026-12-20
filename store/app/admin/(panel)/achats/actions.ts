"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { PURCHASE_ACCOUNTS, isAssetAccount } from "@/lib/accounting/chart";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROOF_KINDS, purchases, suppliers, TX_METHODS, transactions } from "@/lib/db/schema";
import { amount, int, isoDate, isUuid, oneOf, str, today, uuidOrNull } from "@/lib/forms";
import { deleteAttachment, saveAttachment } from "@/lib/media";

const supplierFields = (form: FormData) => ({
  name: str(form, "name", 160),
  rc: str(form, "rc", 60),
  nif: str(form, "nif", 60),
  nis: str(form, "nis", 60),
  ai: str(form, "ai", 60),
  address: str(form, "address", 300),
  phone: str(form, "phone", 40),
  email: str(form, "email", 160),
  rib: str(form, "rib", 60),
  notes: str(form, "notes", 2000),
});

export async function saveSupplier(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const values = supplierFields(form);
  if (!values.name) redirect("/admin/fournisseurs?flash=invalid");
  if (isUuid(id)) await db.update(suppliers).set(values).where(eq(suppliers.id, id));
  else await db.insert(suppliers).values(values);
  revalidatePath("/admin", "layout");
  redirect("/admin/fournisseurs?flash=saved");
}

export async function savePurchase(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  const back = isUuid(id) ? `/admin/achats/${id}` : "/admin/achats/nouveau";
  const account = oneOf(form, "account", PURCHASE_ACCOUNTS as [string, ...string[]], "607");
  const proof = oneOf(form, "proof", PROOF_KINDS, "invoice");
  const ht = amount(form, "ht");
  const rate = Number(oneOf(form, "rate", ["0.19", "0.09", "0"] as const, "0.19"));
  const date = isoDate(form, "date");
  const label = str(form, "label", 300);
  if (!ht || ht <= 0 || !date || !label) redirect(`${back}?flash=invalid`);
  let supplierId = uuidOrNull(form, "supplierId");
  const newSupplier = str(form, "newSupplier", 160);
  if (!supplierId && newSupplier) supplierId = (await db.insert(suppliers).values({ name: newSupplier }).returning({ id: suppliers.id }))[0].id;
  const values = {
    supplierId,
    number: str(form, "number", 80),
    date: date!,
    account,
    label,
    htCents: ht!,
    vatCents: amount(form, "vat") ?? Math.round(ht! * rate),
    stampCents: amount(form, "stamp") ?? 0,
    proof,
    // Only an invoice gives TVA back, and never on a passenger car.
    deductible: form.get("deductible") === "on" && proof === "invoice" && account !== "2182",
    assetYears: isAssetAccount(account) ? int(form, "assetYears", 4, 1, 50) : 0,
    marketId: uuidOrNull(form, "marketId"),
    notes: str(form, "notes", 2000),
  };
  const file = form.get("attachment");
  const attachment = file instanceof File && file.size ? await saveAttachment(file) : null;
  if (file instanceof File && file.size && !attachment) redirect(`${back}?flash=pdf`);
  const extra = attachment ? { attachment, attachmentName: (file as File).name.slice(0, 160) } : {};
  let purchaseId = id;
  if (isUuid(id)) {
    const [before] = await db.select().from(purchases).where(eq(purchases.id, id));
    if (attachment && before?.attachment) await deleteAttachment(before.attachment);
    await db.update(purchases).set({ ...values, ...extra }).where(eq(purchases.id, id));
  } else {
    purchaseId = (await db.insert(purchases).values({ ...values, ...extra, createdBy: user.id }).returning({ id: purchases.id }))[0].id;
    // Paid on the spot: record the payment at once.
    if (form.get("paid") === "on") {
      await db.insert(transactions).values({
        direction: "out", category: "purchase", method: oneOf(form, "method", TX_METHODS, "bank"),
        amountCents: values.htCents + values.vatCents + values.stampCents, purchaseId, occurredOn: values.date, createdBy: user.id,
      });
    }
  }
  revalidatePath("/admin", "layout");
  redirect(`/admin/achats/${purchaseId}?flash=saved`);
}

export async function payPurchase(form: FormData) {
  const user = await requireUser();
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/achats");
  const value = amount(form, "amount");
  if (!value || value <= 0) redirect(`/admin/achats/${id}?flash=invalid`);
  await db.insert(transactions).values({
    direction: "out", category: "purchase", method: oneOf(form, "method", TX_METHODS, "bank"), amountCents: value!,
    reference: str(form, "reference", 80), purchaseId: id, occurredOn: isoDate(form, "date") ?? today(), createdBy: user.id,
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/achats/${id}?flash=payment`);
}

export async function deletePurchase(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) {
    const paid = await db.select({ id: transactions.id }).from(transactions).where(eq(transactions.purchaseId, id)).limit(1);
    if (paid.length) redirect(`/admin/achats/${id}?flash=haspayments`);
    const [row] = await db.delete(purchases).where(eq(purchases.id, id)).returning();
    if (row?.attachment) await deleteAttachment(row.attachment);
  }
  revalidatePath("/admin", "layout");
  redirect("/admin/achats?flash=deleted");
}
