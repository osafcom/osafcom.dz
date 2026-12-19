import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, ilike, sql } from "drizzle-orm";
import { z } from "zod";
import { buyerParty } from "../clients";
import { db } from "../db";
import { CLIENT_TYPES, clients, documentCounters, documents, orderItems, orders, TX_METHODS, transactions } from "../db/schema";
import { today } from "../forms";
import { getSettings } from "../settings";
import { reference } from "../text";
import { PAYMENT_LABEL, sellerParty } from "./flow";
import { signDocument } from "./sign";
import { computeTotals } from "./totals";
import type { DocumentData, Line } from "./types";

export const pastInvoiceInput = z.object({
  paperNumber: z.string().trim().min(1).max(40),
  date: z.iso.date(),
  clientName: z.string().trim().min(2).max(160),
  clientType: z.enum(CLIENT_TYPES),
  address: z.string().trim().max(300).default(""),
  nif: z.string().trim().max(60).default(""),
  nature: z.enum(["services", "goods"]),
  subject: z.string().trim().max(600).default(""),
  lines: z.array(z.object({ name: z.string().trim().min(1).max(300), quantity: z.number().int().min(1).max(99999), unit: z.string().max(30), unitHtCents: z.number().int().min(0), taxRate: z.union([z.literal(0), z.literal(0.09), z.literal(0.19)]) })).min(1).max(100),
  paidOn: z.union([z.literal(""), z.iso.date()]).default(""),
  method: z.enum(TX_METHODS).default("bank"),
  marketId: z.uuid().nullish(),
});

/**
 * An invoice already issued on paper, recorded with its own number and date so that the accounts
 * and declarations are complete. It becomes a delivered order, and a receipt when it was paid.
 */
export async function recordPastInvoice(userId: string, raw: unknown) {
  const parsed = pastInvoiceInput.safeParse(raw);
  if (!parsed.success) return { error: "invalid" as const };
  const input = parsed.data;
  const year = Number(input.date.slice(0, 4));
  // "2025-0001", "12/2025" and "001/25" all mean the number that is not the year.
  const groups: string[] = input.paperNumber.match(/\d+/g) ?? [];
  const digits = (groups.filter((g) => g !== String(year) && g !== String(year % 100)).at(-1) ?? groups.at(-1)) ?? "";
  const seq = Number(digits);
  if (!digits || seq < 1 || seq > 999_999) return { error: "invalid" as const };
  const number = `FAC-${year}-${String(seq).padStart(4, "0")}`;
  const [taken] = await db.select({ id: documents.id }).from(documents).where(and(eq(documents.kind, "invoice"), eq(documents.year, year), eq(documents.seq, seq)));
  if (taken) return { error: "duplicate" as const, number };

  const settings = await getSettings();
  const lines: Line[] = input.lines;
  const totals = computeTotals(lines, {});
  const issuedAt = `${input.date}T09:00:00.000Z`;
  const made = await db.transaction(async (tx) => {
    // This year's automatic numbering goes on after a number taken by hand.
    if (year === Number(today().slice(0, 4))) {
      await tx.insert(documentCounters).values({ kind: "invoice", year, value: seq }).onConflictDoUpdate({ target: [documentCounters.kind, documentCounters.year], set: { value: sql`greatest(${documentCounters.value}, ${seq})` } });
    }
    let [client] = await tx.select().from(clients).where(ilike(clients.name, input.clientName)).limit(1);
    if (!client) [client] = await tx.insert(clients).values({ name: input.clientName, type: input.clientType, address: input.address, nif: input.nif }).returning();
    const [order] = await tx
      .insert(orders)
      .values({ reference: reference("OSF"), viewToken: randomBytes(18).toString("base64url"), status: "delivered", customerName: client.name, phone: client.phone, wilaya: client.wilaya ?? 0, subtotalCents: totals.ttcCents, deliveryCents: 0, totalCents: totals.ttcCents, source: "admin", clientId: client.id, marketId: input.marketId ?? null, createdAt: new Date(issuedAt) })
      .returning();
    await tx.insert(orderItems).values(lines.map((l) => ({ orderId: order.id, name: l.name, quantity: l.quantity, unitCents: Math.round(l.unitHtCents * (1 + l.taxRate)), taxType: l.taxRate === 0.19 ? ("TVA_19" as const) : l.taxRate === 0.09 ? ("TVA_9" as const) : ("EXEMPT" as const), totalCents: Math.round(l.unitHtCents * (1 + l.taxRate)) * l.quantity })));
    const data: DocumentData = {
      issuedAt,
      seller: sellerParty(settings),
      buyer: buyerParty(client),
      lines,
      totals,
      discountPercent: 0,
      vatExempt: false,
      paymentMethod: PAYMENT_LABEL[input.method === "cash" ? "cash" : input.method === "cheque" ? "cheque" : "transfer"],
      notes: input.subject || undefined,
      references: [{ label: "Facture d’origine", number: input.paperNumber }],
    };
    const [doc] = await tx
      .insert(documents)
      .values({ kind: "invoice", year, seq, number, status: "issued", token: randomBytes(24).toString("base64url"), clientId: client.id, orderId: order.id, data, totalCents: totals.netCents, signature: await signDocument({ kind: "invoice", number, data }), createdBy: userId, createdAt: new Date(issuedAt), taxNature: input.nature })
      .returning();
    if (input.paidOn) await tx.insert(transactions).values({ direction: "in", category: input.nature === "goods" ? "sale" : "service", method: input.method, amountCents: totals.netCents, orderId: order.id, occurredOn: input.paidOn, createdBy: userId });
    return doc;
  });
  return { document: made };
}
