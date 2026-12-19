"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ACCOUNTS } from "@/lib/accounting/chart";
import { getTax, saveTax } from "@/lib/accounting/load";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { journalEntries } from "@/lib/db/schema";
import { amount, isoDate, isUuid, str, today } from "@/lib/forms";

/** A hand-written entry (opening balance or adjustment): debit must equal credit. */
export async function addEntry(form: FormData) {
  const user = await requireUser();
  const lines = [];
  for (let i = 0; i < 12; i++) {
    const account = str(form, `account${i}`, 8);
    const debit = amount(form, `debit${i}`) ?? 0;
    const credit = amount(form, `credit${i}`) ?? 0;
    if (account && ACCOUNTS[account] && (debit || credit)) lines.push({ account, debitCents: debit, creditCents: credit });
  }
  const balance = lines.reduce((s, l) => s + l.debitCents - l.creditCents, 0);
  if (lines.length < 2 || balance !== 0) redirect("/admin/ecritures?flash=unbalanced");
  const opening = form.get("opening") === "on";
  await db.insert(journalEntries).values({ date: isoDate(form, "date") ?? today(), label: str(form, "label", 200) || (opening ? "Bilan d’ouverture" : "Écriture"), opening, lines, createdBy: user.id });
  revalidatePath("/admin", "layout");
  redirect("/admin/ecritures?flash=created");
}

export async function deleteEntry(form: FormData) {
  await requireOwner();
  const id = str(form, "id");
  if (isUuid(id)) await db.delete(journalEntries).where(eq(journalEntries.id, id));
  revalidatePath("/admin", "layout");
  redirect("/admin/ecritures?flash=deleted");
}

/** Manual add-backs, deductions and prior losses of a year's taxable result. */
export async function saveAdjustments(form: FormData) {
  await requireUser();
  const year = str(form, "year", 4);
  const tax = await getTax();
  await saveTax({
    adjustments: { ...tax.adjustments, [year]: { addCents: amount(form, "add") ?? 0, removeCents: amount(form, "remove") ?? 0, deficitCents: amount(form, "deficit") ?? 0, note: "" } },
  });
  revalidatePath("/admin", "layout");
  redirect(`/admin/bilan?annee=${year}&flash=saved`);
}
