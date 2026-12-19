"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { cancelInvoice, createDeliveryNote, createInvoice, createPurchaseOrder, markDelivered } from "@/lib/documents/flow";
import { pushOrder, syncErpStatus } from "@/lib/erp";
import { isUuid, isoDate, str } from "@/lib/forms";
import { transitionOrder } from "@/lib/orders";

function ids(form: FormData) {
  const orderId = str(form, "orderId");
  const id = str(form, "id");
  if (!isUuid(orderId)) redirect("/admin/commandes");
  return { orderId, id };
}

export async function makePurchaseOrder(form: FormData) {
  const user = await requireUser();
  const { orderId } = ids(form);
  const doc = await createPurchaseOrder(user.id, orderId);
  redirect(`/admin/commandes/${orderId}?flash=${doc ? "created" : "transition"}`);
}

export async function prepareDelivery(form: FormData) {
  const user = await requireUser();
  const { orderId } = ids(form);
  const count = Number(str(form, "count")) || 0;
  const lines = Array.from({ length: Math.min(count, 200) }, (_, index) => ({
    index,
    quantity: Math.max(0, Math.floor(Number(str(form, `quantity-${index}`)) || 0)),
    serials: str(form, `serials-${index}`, 8000)
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean),
  }));
  // Preparing a delivery confirms the order first, so it reaches the ERP like any confirmed order.
  if (await transitionOrder(orderId, "confirmed", user.id)) await pushOrder(orderId, user.id);
  const note = await createDeliveryNote(user.id, orderId, {
    lines,
    address: str(form, "address", 300),
    driverName: str(form, "driverName", 120),
    driverId: str(form, "driverId", 60),
    vehicle: str(form, "vehicle", 60),
  });
  if (note) await syncErpStatus(orderId, user.id);
  revalidatePath("/admin", "layout");
  redirect(note ? `/admin/commandes/${orderId}?flash=created` : `/admin/commandes/${orderId}/livraison?flash=nodelivery`);
}

export async function confirmDelivery(form: FormData) {
  const user = await requireUser();
  const { orderId, id } = ids(form);
  const result = isUuid(id) ? await markDelivered(user.id, id) : null;
  if (result?.orderDelivered) await syncErpStatus(orderId, user.id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/commandes/${orderId}?flash=${result ? "delivered" : "transition"}`);
}

export async function makeInvoice(form: FormData) {
  const user = await requireUser();
  const { orderId } = ids(form);
  const invoice = await createInvoice(user.id, orderId, str(form, "method", 20), isoDate(form, "due") ?? undefined);
  redirect(`/admin/commandes/${orderId}?flash=${invoice ? "invoiced" : "transition"}`);
}

export async function creditInvoice(form: FormData) {
  const user = await requireUser();
  const { orderId, id } = ids(form);
  const credit = isUuid(id) ? await cancelInvoice(user.id, id) : null;
  redirect(`/admin/commandes/${orderId}?flash=${credit ? "credited" : "transition"}`);
}
