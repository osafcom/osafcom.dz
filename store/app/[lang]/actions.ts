"use server";

import { after } from "next/server";
import { z } from "zod";
import { getActiveByIds } from "@/lib/catalog";
import { createLead, notifyNewLead } from "@/lib/leads";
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

export type LeadState = { sent?: string; error?: "invalid" | "rate" };

export async function quoteAction(_: LeadState, form: FormData): Promise<LeadState> {
  if (text(form, "website")) return { error: "invalid" };
  if (!(await allow(`lead:${await clientIp()}`, 6, 600))) return { error: "rate" };
  const lead = await createLead({
    type: "quote",
    name: text(form, "name"),
    company: text(form, "company"),
    phone: text(form, "phone"),
    email: text(form, "email"),
    message: text(form, "message"),
    items: json(text(form, "items")) ?? [],
    locale: text(form, "locale"),
    source: "store",
  });
  if (!lead) return { error: "invalid" };
  after(() => notifyNewLead(lead));
  return { sent: lead.reference };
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
