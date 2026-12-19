import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { and, desc, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { documents, orderEvents, orders, paymentAttempts, paymentRequests, transactions } from "../db/schema";
import { PAYMENT_LABEL } from "../documents/flow";
import { getDocumentByToken, type Document, type Tx } from "../documents/store";
import { today } from "../forms";
import { formatDZD } from "../money";
import { storeUrl } from "../site";
import { confirm, readAnswer, register, satimConfig } from "./satim";

export const MIN_CENTS = 5_000; // SATIM's lowest amount: 50 DA
export type PaymentRequest = typeof paymentRequests.$inferSelect;
export type PaymentAttempt = typeof paymentAttempts.$inferSelect;

export const paymentsEnabled = () => !!satimConfig();

async function paidCents(orderId: string, tx: Tx | typeof db = db): Promise<number> {
  const [row] = await tx
    .select({ sum: sql<string>`coalesce(sum(case when ${transactions.direction} = 'in' then ${transactions.amountCents} else -${transactions.amountCents} end), 0)` })
    .from(transactions)
    .where(and(eq(transactions.orderId, orderId), eq(transactions.status, "confirmed")));
  return Number(row?.sum ?? 0);
}

/** What is still to be paid on an order, or on its invoice (which can add the stamp duty). */
export async function amountDue(orderId: string, documentId: string | null, tx: Tx | typeof db = db): Promise<number> {
  const [order] = await tx.select().from(orders).where(eq(orders.id, orderId));
  if (!order || order.status === "cancelled" || order.status === "returned") return 0;
  let total = order.totalCents;
  if (documentId) {
    const [doc] = await tx.select().from(documents).where(eq(documents.id, documentId));
    if (!doc || doc.status === "cancelled") return 0;
    total = doc.data.totals.netCents;
  }
  return Math.max(0, total - (await paidCents(orderId, tx)));
}

/** A link asking for this amount; the same open link is reused rather than multiplied. */
export async function openRequest(input: { orderId: string; documentId?: string | null; amountCents: number; createdBy?: string | null }): Promise<PaymentRequest> {
  const open = await db
    .select()
    .from(paymentRequests)
    .where(and(eq(paymentRequests.orderId, input.orderId), eq(paymentRequests.status, "open"), eq(paymentRequests.amountCents, input.amountCents)));
  const same = open.find((r) => r.documentId === (input.documentId ?? null));
  if (same) return same;
  const [row] = await db
    .insert(paymentRequests)
    .values({ token: randomBytes(18).toString("base64url"), orderId: input.orderId, documentId: input.documentId ?? null, amountCents: input.amountCents, createdBy: input.createdBy ?? null })
    .returning();
  return row;
}

/** Whether an invoice can be paid online: not paid in cash (its total then carries stamp duty). */
export const payableInvoice = (doc: Document) => doc.kind === "invoice" && doc.status === "issued" && doc.data.paymentMethod !== PAYMENT_LABEL.cash && !!doc.orderId;

/** The link behind an invoice's payment QR code, or null when there is nothing to pay. */
export async function requestForDocument(token: string): Promise<PaymentRequest | null> {
  const doc = await getDocumentByToken(token);
  if (!doc || !payableInvoice(doc)) return null;
  const due = await amountDue(doc.orderId!, doc.id);
  return due >= MIN_CENTS ? openRequest({ orderId: doc.orderId!, documentId: doc.id, amountCents: due }) : null;
}

export async function getPayment(token: string) {
  const [request] = await db.select().from(paymentRequests).where(eq(paymentRequests.token, token));
  if (!request) return null;
  const [order] = await db.select().from(orders).where(eq(orders.id, request.orderId));
  const [document] = request.documentId ? await db.select().from(documents).where(eq(documents.id, request.documentId)) : [];
  const attempts = await db.select().from(paymentAttempts).where(eq(paymentAttempts.requestId, request.id)).orderBy(desc(paymentAttempts.createdAt));
  const due = await amountDue(request.orderId, request.documentId);
  return { request, order, document: document ?? null, attempts, due, reference: document?.number ?? order.reference };
}

// Ten characters, as SATIM allows, with no look-alikes.
const newOrderNumber = () => Array.from({ length: 10 }, () => "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"[randomInt(32)]).join("");

export type StartResult = { ok: true; url: string } | { ok: false; error: "closed" | "paid" | "amount" | "unavailable" | "gateway"; message?: string };

export async function startPayment(token: string, { lang, email }: { lang: "fr" | "ar" | "en"; email: string }): Promise<StartResult> {
  const config = satimConfig();
  if (!config) return { ok: false, error: "unavailable" };
  const found = await getPayment(token);
  if (!found || found.request.status === "cancelled") return { ok: false, error: "closed" };
  const amountCents = Math.min(found.request.amountCents, found.due);
  if (found.request.status === "paid" || found.due <= 0) return { ok: false, error: "paid" };
  if (amountCents < MIN_CENTS) return { ok: false, error: "amount" };

  const [attempt] = await db.insert(paymentAttempts).values({ requestId: found.request.id, orderNumber: newOrderNumber(), amountCents, locale: lang, email }).returning();
  const fail = (message: string) => db.update(paymentAttempts).set({ status: "failed", message, updatedAt: new Date() }).where(eq(paymentAttempts.id, attempt.id));
  let registered;
  try {
    registered = await register(config, {
      orderNumber: attempt.orderNumber,
      amountCents,
      returnUrl: `${storeUrl()}/${lang}/payer/${token}/retour/${attempt.orderNumber}`,
      lang,
      description: `OSAFCOM ${found.reference}`,
    });
  } catch {
    await fail("SATIM injoignable");
    return { ok: false, error: "unavailable" };
  }
  if (!registered.ok) {
    await fail(registered.message);
    return { ok: false, error: "gateway", message: registered.message };
  }
  await db.update(paymentAttempts).set({ gatewayOrderId: registered.gatewayOrderId, updatedAt: new Date() }).where(eq(paymentAttempts.id, attempt.id));
  return { ok: true, url: registered.formUrl };
}

/**
 * Asks SATIM what happened to a trip and records it, once: a paid amount enters the finances and
 * the order's history. Safe to call again; `paidNow` is true only for the call that recorded it.
 */
export async function settlePayment(token: string, orderNumber: string): Promise<{ attempt: PaymentAttempt; paidNow: boolean; rejected: boolean } | null> {
  const found = await getPayment(token);
  const known = found?.attempts.find((a) => a.orderNumber === orderNumber);
  if (!found || !known) return null;
  const rejected = !!(known.answer as { rejected?: boolean } | null)?.rejected;
  const config = satimConfig();
  if (known.status !== "pending" || !known.gatewayOrderId || !config) return { attempt: known, paidNow: false, rejected };

  return db.transaction(async (tx) => {
    const [attempt] = await tx.select().from(paymentAttempts).where(eq(paymentAttempts.id, known.id)).for("update");
    if (attempt.status !== "pending") return { attempt, paidNow: false, rejected: !!(attempt.answer as { rejected?: boolean } | null)?.rejected };
    let raw: unknown;
    try {
      raw = await confirm(config, attempt.gatewayOrderId!, attempt.locale);
    } catch {
      return { attempt, paidNow: false, rejected: false }; // still unknown: check again later
    }
    const answer = readAnswer(raw, { orderNumber: attempt.orderNumber, amountCents: attempt.amountCents });
    const [updated] = await tx
      .update(paymentAttempts)
      .set({
        status: answer.outcome,
        respCode: answer.respCode,
        message: answer.message,
        approvalCode: answer.approvalCode,
        pan: answer.pan,
        answer: { ...(typeof raw === "object" && raw ? raw : {}), rejected: answer.rejected },
        paidAt: answer.outcome === "paid" ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(paymentAttempts.id, attempt.id))
      .returning();
    if (answer.outcome !== "paid") return { attempt: updated, paidNow: false, rejected: answer.rejected };

    await tx.insert(transactions).values({
      direction: "in",
      category: "sale",
      method: answer.pan?.startsWith("628058") ? "edahabia" : "cib", // Algérie Poste's card numbers
      amountCents: attempt.amountCents,
      reference: answer.approvalCode || attempt.orderNumber,
      orderId: found.request.orderId,
      occurredOn: today(),
    });
    await tx.insert(orderEvents).values({ orderId: found.request.orderId, message: `Paiement en ligne de ${formatDZD(attempt.amountCents)} (autorisation ${answer.approvalCode || "—"})` });
    if (attempt.amountCents >= found.request.amountCents || (await amountDue(found.request.orderId, found.request.documentId, tx)) <= 0) {
      await tx.update(paymentRequests).set({ status: "paid", updatedAt: new Date() }).where(eq(paymentRequests.id, found.request.id));
    }
    return { attempt: updated, paidNow: true, rejected: false };
  });
}
