"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ORDER_STATUSES, TX_METHODS, orders, transactions } from "@/lib/db/schema";
import { erpConfig, pushOrder, syncErpStatus } from "@/lib/erp";
import { amount, isUuid, isoDate, oneOf, str, today } from "@/lib/forms";
import { formatDZD } from "@/lib/money";
import { addOrderEvent, setDeliveryFee, transitionOrder } from "@/lib/orders";

function orderId(form: FormData): string {
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/commandes");
  return id;
}

const back = (id: string, flash: string) => redirect(`/admin/commandes/${id}?flash=${flash}`);

export async function changeStatus(form: FormData) {
  const user = await requireUser();
  const id = orderId(form);
  const to = oneOf(form, "status", ORDER_STATUSES, "new");
  if (!(await transitionOrder(id, to, user.id))) back(id, "transition");
  // A confirmed order goes to the ERP, and later status changes follow it there.
  if (to === "confirmed") await pushOrder(id, user.id);
  await syncErpStatus(id, user.id);
  revalidatePath("/admin", "layout"); // the sidebar counts new orders
  back(id, "status");
}

export async function sendToErp(form: FormData) {
  const user = await requireUser();
  const id = orderId(form);
  if (!erpConfig()) back(id, "erpoff");
  await pushOrder(id, user.id);
  await syncErpStatus(id, user.id);
  const [order] = await db.select({ erpState: orders.erpState, erpError: orders.erpError }).from(orders).where(eq(orders.id, id));
  back(id, order?.erpState === "synced" && !order.erpError ? "erpok" : "erp");
}

export async function recordPayment(form: FormData) {
  const user = await requireUser();
  const id = orderId(form);
  const cents = amount(form, "amount");
  if (!cents) back(id, "price");
  const refund = str(form, "kind") === "refund";
  const method = oneOf(form, "method", TX_METHODS, "cash");
  await db.insert(transactions).values({
    direction: refund ? "out" : "in",
    category: refund ? "refund" : "sale",
    method,
    amountCents: cents!,
    reference: str(form, "reference", 100),
    orderId: id,
    occurredOn: isoDate(form, "date") ?? today(),
    createdBy: user.id,
  });
  await addOrderEvent(id, user.id, `${refund ? "Remboursement" : "Paiement"} de ${formatDZD(cents!)}`);
  back(id, "payment");
}

export async function updateDelivery(form: FormData) {
  const user = await requireUser();
  const id = orderId(form);
  const raw = str(form, "delivery");
  const cents = raw === "" ? null : amount(form, "delivery");
  if (raw !== "" && cents === null) back(id, "price");
  await setDeliveryFee(id, cents, user.id);
  back(id, "saved");
}

export async function saveNotes(form: FormData) {
  await requireUser();
  const id = orderId(form);
  await db.update(orders).set({ internalNotes: str(form, "internalNotes", 4000), updatedAt: new Date() }).where(eq(orders.id, id));
  back(id, "saved");
}
