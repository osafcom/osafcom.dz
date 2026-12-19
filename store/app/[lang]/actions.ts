"use server";

import { after } from "next/server";
import { z } from "zod";
import { getActiveByIds, searchForQuote } from "@/lib/catalog";
import { createQuoteRequest } from "@/lib/documents/flow";
import { notifyNewLead } from "@/lib/leads";
import { deleteAttachment, saveAttachment } from "@/lib/media";
import { pushTeam } from "@/lib/push";
import { notifyTeam } from "@/lib/mail";
import { formatDZD } from "@/lib/money";
import { findOrderForCustomer, getOrder, placeOrder, type OrderErrorCode } from "@/lib/orders";
import type { OrderStatus } from "@/lib/order-status";
import { toCartProduct } from "@/lib/product";
import { allow, clientIp } from "@/lib/rate-limit";
import { displayPhone } from "@/lib/text";

const text = (form: FormData, key: string) => String(form.get(key) ?? "");

function json(value: string): unknown {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

async function announceOrder(id: string) {
  const found = await getOrder(id);
  if (!found) return;
  const { order, items } = found;
  await pushTeam("Nouvelle commande", `${order.reference} · ${order.customerName} · ${formatDZD(order.totalCents)}`, `/admin/commandes/${order.id}`);
  await notifyTeam(`Nouvelle commande ${order.reference} : ${formatDZD(order.totalCents)}`, [
    `${order.customerName}, ${displayPhone(order.phone)}`,
    order.company,
    ...items.map((i) => `${i.quantity} × ${i.name}`),
    order.notes && `Remarque : ${order.notes}`,
  ]);
}

export type CheckoutState = { error?: OrderErrorCode | "rate"; name?: string; redirect?: string };

export async function placeOrderAction(_: CheckoutState, form: FormData): Promise<CheckoutState> {
  if (text(form, "website")) return { error: "generic" }; // honeypot
  if (!(await allow(`order:${await clientIp()}`, 8, 600))) return { error: "rate" };

  const fields = ["name", "phone", "email", "company", "taxId", "wilaya", "commune", "address", "deliveryMode", "paymentMethod", "notes", "locale", "idempotencyKey"];
  const result = await placeOrder({ ...Object.fromEntries(fields.map((f) => [f, text(form, f)])), lines: json(text(form, "lines")) });
  if (!result.ok) return { error: result.error, name: result.name };
  if (!result.duplicate) after(() => announceOrder(result.id));
  return { redirect: `/${text(form, "locale") || "fr"}/merci/${result.reference}?k=${result.viewToken}` };
}

/** Current price and stock for what is in the visitor's cart. */
export async function refreshCartAction(ids: string[]) {
  const parsed = z.array(z.uuid()).max(50).safeParse(ids);
  if (!parsed.success) return null;
  return (await getActiveByIds(parsed.data)).map(toCartProduct);
}

/** Products matching what the visitor types on the quote page. */
export async function searchCatalogAction(query: string) {
  const q = String(query).slice(0, 80).trim();
  if (q.length < 2) return [];
  return searchForQuote(q);
}

export type QuoteState = { done?: { number: string; token: string }; error?: "invalid" | "file" | "rate" };

export async function quoteRequestAction(_: QuoteState, form: FormData): Promise<QuoteState> {
  if (text(form, "website")) return { error: "invalid" };
  if (!(await allow(`quote:${await clientIp()}`, 5, 600))) return { error: "rate" };
  const file = form.get("attachment");
  let attachment = "";
  if (file instanceof File && file.size) {
    const saved = await saveAttachment(file);
    if (!saved) return { error: "file" };
    attachment = saved;
  }
  const company = text(form, "clientType") === "company";
  const fields = ["name", "phone", "email", "address", "rc", "nif", "nis", "ai", "message", "locale"];
  const created = await createQuoteRequest({
    ...Object.fromEntries(fields.map((f) => [f, text(form, f)])),
    company: company ? text(form, "company") : "",
    type: company ? "company" : "individual",
    wilaya: text(form, "wilaya") || undefined,
    items: json(text(form, "items")) ?? [],
    attachment,
    attachmentName: attachment ? (file as File).name.slice(0, 160) : "",
  });
  if (!created) {
    if (attachment) await deleteAttachment(attachment);
    return { error: "invalid" };
  }
  const { document, lead } = created;
  after(async () => {
    await Promise.all([
      notifyNewLead(lead),
      pushTeam("Nouvelle demande de devis", `${document.number} · ${lead.company || lead.name}`, `/admin/prospects/${lead.id}`),
    ]);
  });
  return { done: { number: document.number, token: document.token } };
}

export type TrackState = {
  order?: { reference: string; status: OrderStatus; createdAt: string; totalCents: number; items: { name: string; quantity: number }[] };
  notFound?: boolean;
  error?: "rate";
};

export async function trackAction(_: TrackState, form: FormData): Promise<TrackState> {
  if (!(await allow(`track:${await clientIp()}`, 20, 600))) return { error: "rate" };
  const found = await findOrderForCustomer(text(form, "reference"), text(form, "phone"));
  if (!found) return { notFound: true };
  const { order, items } = found;
  return {
    order: {
      reference: order.reference,
      status: order.status,
      createdAt: order.createdAt.toISOString(),
      totalCents: order.totalCents,
      items: items.map((i) => ({ name: i.name, quantity: i.quantity })),
    },
  };
}
