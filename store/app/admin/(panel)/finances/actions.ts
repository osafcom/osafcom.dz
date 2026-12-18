"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TX_CATEGORIES, TX_DIRECTIONS, TX_METHODS, transactions } from "@/lib/db/schema";
import { amount, isUuid, isoDate, oneOf, str, today, uuidOrNull } from "@/lib/forms";

export async function addTransaction(form: FormData) {
  const user = await requireUser();
  const cents = amount(form, "amount");
  const month = (isoDate(form, "date") ?? today()).slice(0, 7);
  if (!cents) redirect(`/admin/finances?flash=price&mois=${month}`);
  const direction = oneOf(form, "direction", TX_DIRECTIONS, "out");
  await db.insert(transactions).values({
    direction,
    category: oneOf(form, "category", TX_CATEGORIES, "other"),
    method: oneOf(form, "method", TX_METHODS, "cash"),
    amountCents: cents!,
    note: str(form, "note", 500),
    reference: str(form, "reference", 100),
    projectId: uuidOrNull(form, "projectId"),
    occurredOn: isoDate(form, "date") ?? today(),
    createdBy: user.id,
  });
  redirect(`/admin/finances?flash=created&mois=${month}`);
}

/** Entries are never erased: a mistake is cancelled and stays visible. */
export async function cancelTransaction(form: FormData) {
  await requireOwner();
  const id = str(form, "id");
  if (isUuid(id)) await db.update(transactions).set({ status: "cancelled" }).where(eq(transactions.id, id));
  redirect(`/admin/finances?flash=saved&mois=${str(form, "month", 7)}`);
}
