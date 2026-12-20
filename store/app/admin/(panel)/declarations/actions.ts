"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { saveTax } from "@/lib/accounting/load";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents, filings, transactions } from "@/lib/db/schema";
import { amount, isoDate, isUuid, oneOf, str } from "@/lib/forms";

/** Records that a G50 or G4 was filed, and what was paid. */
export async function recordFiling(form: FormData) {
  const kind = oneOf(form, "kind", ["g50", "g4"] as const, "g50");
  const period = str(form, "period", 7);
  if (!/^\d{4}(-\d{2})?$/.test(period)) redirect("/admin/declarations?flash=invalid");
  const values = {
    kind,
    period,
    filedOn: isoDate(form, "filedOn"),
    paidOn: isoDate(form, "paidOn"),
    collectedCents: amount(form, "collected") ?? 0,
    deductibleCents: amount(form, "deductible") ?? 0,
    paidCents: amount(form, "paid") ?? 0,
    stampCents: amount(form, "stamp") ?? 0,
    ibsCents: amount(form, "ibs") ?? 0,
    otherCents: amount(form, "other") ?? 0,
    note: str(form, "note", 1000),
  };
  const user = await requireUser();
  // The payment also shows in Finances, so the bank balance there stays right; it is entered once, here.
  await db.transaction(async (tx) => {
    const [filing] = await tx.insert(filings).values(values).onConflictDoUpdate({ target: [filings.kind, filings.period], set: values }).returning({ id: filings.id });
    await tx.delete(transactions).where(eq(transactions.filingId, filing.id));
    if (values.paidOn && values.paidCents > 0) {
      await tx.insert(transactions).values({ direction: "out", category: "tax", method: "bank", amountCents: values.paidCents, occurredOn: values.paidOn, note: kind === "g50" ? `G50 ${period}` : `IBS ${period} (G4)`, filingId: filing.id, createdBy: user.id });
    }
  });
  revalidatePath("/admin", "layout");
  redirect(kind === "g50" ? `/admin/declarations/${period}?flash=filed` : `/admin/bilan?annee=${period}&flash=filed`);
}

/** Whether an invoice sells goods or services: it decides when its TVA is due. */
export async function setTaxNature(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.update(documents).set({ taxNature: oneOf(form, "nature", ["auto", "services", "goods"] as const, "auto") }).where(eq(documents.id, id));
  revalidatePath("/admin", "layout");
  redirect(`/admin/declarations/${str(form, "month", 7)}?flash=saved`);
}

/** Corrects the day money was received, which decides the month its TVA is declared. */
export async function setReceiptDate(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const date = isoDate(form, "date");
  if (isUuid(id) && date) await db.update(transactions).set({ occurredOn: date, note: "" }).where(eq(transactions.id, id));
  revalidatePath("/admin", "layout");
  redirect(`/admin/declarations?annee=${(date ?? "").slice(0, 4)}&flash=saved`);
}

export async function saveTaxSettings(form: FormData) {
  await requireOwner();
  const year = str(form, "year", 4);
  await saveTax({
    ibsRate: Number(oneOf(form, "ibsRate", ["0.19", "0.23", "0.26"] as const, "0.26")),
    labelDate: isoDate(form, "labelDate") ?? "",
    exemption: form.get("exemption") === "on",
    renewed: form.get("renewed") === "on",
    exemptFrom: Number(str(form, "exemptFrom", 4)) || undefined,
    exemptTo: Number(str(form, "exemptTo", 4)) || undefined,
    startMonth: /^\d{4}-\d{2}$/.test(str(form, "startMonth")) ? str(form, "startMonth") : "2025-01",
    openingVatCreditCents: amount(form, "openingCredit") ?? 0,
  });
  revalidatePath("/admin", "layout");
  redirect(str(form, "back") === "reglages" ? "/admin/reglages?flash=saved" : `/admin/bilan?annee=${year}&flash=saved`);
}

/** The accounting year's date of an invoice, when it differs from its own date (empty: its date). */
export async function setBookedOn(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.update(documents).set({ bookedOn: isoDate(form, "date") }).where(eq(documents.id, id));
  revalidatePath("/admin", "layout");
  redirect(`/admin/declarations/${str(form, "month", 7)}?flash=saved`);
}
