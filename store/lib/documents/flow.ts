import "server-only";
import { randomBytes } from "node:crypto";
import { and, asc, eq, inArray, ne, notExists, or, sql } from "drizzle-orm";
import { z } from "zod";
import { buyerParty, clientInput, findOrCreateClient, getClient, typedParty, wilayaName, type Client } from "../clients";
import { db } from "../db";
import { documents, leadActivities, leads, orderEvents, orderItems, orders, products, warranties, warrantyClaims, type TAX_TYPES, markets } from "../db/schema";
import { today } from "../forms";
import { TAX_RATE, htFromTtc } from "../money";
import type { OrderStatus } from "../order-status";
import { getSettings, type StoreSettings } from "../settings";
import { displayPhone, normalizePhone, reference } from "../text";
import { createDocument, getDocument, isExpired, rewriteDocument, type Document, type Tx } from "./store";
import { computeTotals } from "./totals";
import type { DocumentData, Line, Seller } from "./types";

type TaxType = (typeof TAX_TYPES)[number];

export function sellerParty(s: StoreSettings): Seller {
  return {
    name: s.legalName || s.storeName,
    legalForm: s.legalForm || undefined,
    capital: s.capital || undefined,
    activity: s.activity || undefined,
    address: s.addressFr || undefined,
    phone: s.phone ? displayPhone(s.phone) : undefined,
    fax: s.fax || undefined,
    email: s.email || undefined,
    website: s.website || undefined,
    bp: s.bp || undefined,
    startupLabel: s.startupLabel || undefined,
    rc: s.rc || undefined,
    nif: s.nif || undefined,
    nis: s.nis || undefined,
    ai: s.ai || undefined,
    bankName: s.bankName || undefined,
    rib: s.rib || undefined,
    ccp: s.ccp || undefined,
    accountHolder: s.accountHolder || undefined,
  };
}

const addDays = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

export function addMonths(day: string, months: number): string {
  const date = new Date(`${day}T12:00:00Z`);
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1, 12));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(date.getUTCDate(), lastDay));
  return target.toISOString().slice(0, 10);
}

const emptyTotals = computeTotals([]);

// ------------------------------------------------------------------ 1. a client's request

export const requestInput = clientInput.extend({
  items: z.array(z.object({ productId: z.uuid(), quantity: z.number().int().min(1).max(9999) })).max(60).default([]),
  message: z.string().trim().max(5000).default(""),
  locale: z.enum(["fr", "ar", "en"]).default("fr"),
  attachment: z.string().max(80).default(""),
  attachmentName: z.string().max(160).default(""),
});

/** A call for tenders from the website: kept as a prospect, and as a signed document the client can download. */
export async function createQuoteRequest(raw: unknown) {
  const parsed = requestInput.safeParse(raw);
  if (!parsed.success) return null;
  const input = parsed.data;
  if (input.name.length < 2 || (!input.phone && !input.email) || (!input.items.length && input.message.length < 5 && !input.attachment)) return null;
  const store = await getSettings();
  const ids = input.items.map((i) => i.productId);
  const catalog = ids.length ? await db.select().from(products).where(and(inArray(products.id, ids), eq(products.active, true))) : [];
  const lines: Line[] = input.items.flatMap((item) => {
    const p = catalog.find((c) => c.id === item.productId);
    return p ? [{ productId: p.id, name: p.name, quantity: item.quantity, unit: p.unit, unitHtCents: 0, taxRate: 0 }] : [];
  });

  return db.transaction(async (tx) => {
    const client = await findOrCreateClient(tx, input);
    if (!client) return null;
    const [lead] = await tx
      .insert(leads)
      .values({
        reference: reference("DEM"),
        type: "quote",
        name: input.name,
        company: input.company,
        phone: normalizePhone(input.phone) ?? input.phone,
        email: input.email,
        message: input.message,
        items: lines.map((l) => ({ productId: l.productId, name: l.name, quantity: l.quantity })),
        clientId: client.id,
        attachment: input.attachment,
        attachmentName: input.attachmentName,
        locale: input.locale,
        source: "store",
      })
      .returning();
    const data: DocumentData = {
      issuedAt: new Date().toISOString(),
      seller: sellerParty(store),
      buyer: typedParty(input),
      lines,
      totals: emptyTotals,
      discountPercent: 0,
      vatExempt: store.vatExempt,
      message: input.message || undefined,
      references: input.attachmentName ? [{ label: "Pièce jointe", number: input.attachmentName }] : undefined,
    };
    const document = await createDocument(tx, { kind: "request", status: "received", data, clientId: client.id, leadId: lead.id });
    await tx.update(leads).set({ reference: document.number }).where(eq(leads.id, lead.id));
    return { client, document, lead: { ...lead, reference: document.number } };
  });
}

// ------------------------------------------------------------------ 2. the quote

export const lineInput = z.object({
  productId: z.uuid().optional(),
  name: z.string().trim().min(1).max(300),
  description: z.string().trim().max(20_000).optional(), // a tender's line can hold its whole specification
  quantity: z.number().int().min(1).max(99999),
  unit: z.string().trim().min(1).max(30).default("unité"),
  unitHtCents: z.number().int().min(0).max(10_000_000_000),
  taxRate: z.union([z.literal(0), z.literal(0.09), z.literal(0.19)]),
  warrantyMonths: z.number().int().min(0).max(120).optional(),
});

export const quoteInput = z.object({
  clientId: z.uuid(),
  lines: z.array(lineInput).min(1).max(100),
  discountPercent: z.number().min(0).max(100).default(0),
  validityDays: z.number().int().min(1).max(365).default(30),
  paymentTerms: z.string().trim().max(500).default(""),
  deliveryTerms: z.string().trim().max(500).default(""),
  notes: z.string().trim().max(2000).default(""),
  requestId: z.uuid().optional(),
  marketId: z.uuid().optional(),
});

export type QuoteInput = z.input<typeof quoteInput>;

function quoteData(client: Client, input: z.output<typeof quoteInput>, store: StoreSettings, references: DocumentData["references"]): DocumentData {
  const lines = input.lines.map((l) => ({ ...l, taxRate: store.vatExempt ? 0 : l.taxRate }));
  return {
    issuedAt: new Date().toISOString(),
    seller: sellerParty(store),
    buyer: buyerParty(client),
    lines,
    totals: computeTotals(lines, { discountPercent: input.discountPercent, vatExempt: store.vatExempt }),
    discountPercent: input.discountPercent,
    vatExempt: store.vatExempt,
    paymentTerms: input.paymentTerms || undefined,
    deliveryTerms: input.deliveryTerms || undefined,
    notes: [input.notes, store.documentNote].filter(Boolean).join("\n") || undefined,
    validUntil: addDays(today(), input.validityDays),
    references,
  };
}

/** Creates or updates a draft quote. A sent quote is never edited: it is duplicated instead. */
export async function saveQuote(userId: string, raw: unknown, quoteId?: string): Promise<Document | null> {
  const parsed = quoteInput.safeParse(raw);
  if (!parsed.success) return null;
  const input = parsed.data;
  const client = await getClient(input.clientId);
  if (!client) return null;
  const store = await getSettings();
  const request = input.requestId ? await getDocument(input.requestId) : null;
  const references = request?.kind === "request" ? [{ label: "Votre demande", number: request.number }] : undefined;
  const data = quoteData(client, input, store, references);

  return db.transaction(async (tx) => {
    if (quoteId) {
      const [current] = await tx.select().from(documents).where(eq(documents.id, quoteId)).for("update");
      if (!current || current.kind !== "quote" || current.status !== "draft") return null;
      return rewriteDocument(tx, current, { ...data, references: current.data.references ?? data.references }, { clientId: client.id });
    }
    return createDocument(tx, {
      kind: "quote",
      status: "draft",
      data,
      clientId: client.id,
      leadId: request?.leadId ?? null,
      parentId: request?.id ?? null,
      marketId: input.marketId ?? null,
      createdBy: userId,
    });
  });
}

/** Marks a draft as sent: dated today, valid from today, and linked to its request. */
export async function issueQuote(userId: string, quoteId: string): Promise<Document | null> {
  // Legal details filled in since the draft was saved go on the signed quote.
  const seller = sellerParty(await getSettings());
  return db.transaction(async (tx) => {
    const [quote] = await tx.select().from(documents).where(eq(documents.id, quoteId)).for("update");
    if (!quote || quote.kind !== "quote" || quote.status !== "draft") return null;
    const days = quote.validUntil
      ? Math.max(1, Math.round((Date.parse(quote.validUntil) - Date.parse(quote.data.issuedAt.slice(0, 10))) / 86_400_000))
      : 30;
    const data = { ...quote.data, seller, issuedAt: new Date().toISOString(), validUntil: addDays(today(), days) };
    const sent = await rewriteDocument(tx, quote, data, { status: "sent" });
    if (quote.parentId) await tx.update(documents).set({ status: "quoted" }).where(and(eq(documents.id, quote.parentId), eq(documents.kind, "request")));
    if (quote.leadId) {
      await tx.update(leads).set({ status: "proposal", valueCents: data.totals.ttcCents, updatedAt: new Date() }).where(eq(leads.id, quote.leadId));
      await tx.insert(leadActivities).values({ leadId: quote.leadId, userId, body: `Devis ${quote.number} envoyé` });
    }
    return sent;
  });
}

// ------------------------------------------------------------------ 3. acceptance → order (bon de commande)

const TAX_TYPE: Record<string, TaxType> = { "0.19": "TVA_19", "0.09": "TVA_9", "0": "EXEMPT" };

/** The order and purchase order that follow an accepted quote, at the prices the client accepted. */
async function orderFromQuote(tx: Tx, quote: Document, contact: { name: string; phone: string }, userId: string | null) {
  const client = quote.clientId ? await getClient(quote.clientId) : null;
  const { data } = quote;
  const factor = 1 - data.discountPercent / 100;
  const missing: string[] = [];
  const items: (typeof orderItems.$inferInsert)[] = [];
  for (const line of data.lines) {
    const unitCents = Math.round(line.unitHtCents * factor * (1 + line.taxRate));
    let productId = line.productId ?? null;
    if (productId) {
      const [product] = await tx.select({ stock: products.stock }).from(products).where(eq(products.id, productId)).for("update");
      if (!product) productId = null;
      else if (product.stock !== null) {
        if (product.stock >= line.quantity) await tx.update(products).set({ stock: sql`${products.stock} - ${line.quantity}` }).where(eq(products.id, productId));
        else {
          // Not linked, so that cancelling the order does not put back stock that never left.
          missing.push(`${line.quantity} × ${line.name}`);
          productId = null;
        }
      }
    }
    items.push({ orderId: "", productId, name: line.name, unitCents, taxType: TAX_TYPE[String(line.taxRate)] ?? "TVA_19", quantity: line.quantity, totalCents: unitCents * line.quantity });
  }
  const [order] = await tx
    .insert(orders)
    .values({
      reference: reference("OSF"),
      viewToken: randomBytes(18).toString("base64url"),
      customerName: contact.name || client?.name || data.buyer.name,
      phone: client?.phone || normalizePhone(contact.phone) || contact.phone,
      email: client?.email ?? "",
      company: client?.type === "individual" ? "" : (client?.name ?? ""),
      taxId: client?.nif ?? "",
      wilaya: client?.wilaya ?? 26,
      commune: client?.commune ?? "",
      address: client?.address ?? "",
      deliveryMode: "home",
      paymentMethod: "transfer",
      notes: `Devis ${quote.number}`,
      subtotalCents: data.totals.ttcCents,
      deliveryCents: 0,
      totalCents: data.totals.ttcCents,
      source: "quote",
      clientId: quote.clientId,
      marketId: quote.marketId,
    })
    .returning();
  await tx.insert(orderItems).values(items.map((i) => ({ ...i, orderId: order.id })));
  await tx.insert(orderEvents).values({ orderId: order.id, userId, message: `Devis ${quote.number} accepté par ${contact.name || "le client"}` });
  if (missing.length) await tx.insert(orderEvents).values({ orderId: order.id, userId, message: `Stock insuffisant, à approvisionner : ${missing.join(", ")}` });

  const orderData: DocumentData = {
    ...data,
    issuedAt: new Date().toISOString(),
    validUntil: undefined,
    references: [{ label: "Devis", number: quote.number }],
  };
  const purchaseOrder = await createDocument(tx, {
    kind: "purchase_order",
    status: "issued",
    data: orderData,
    clientId: quote.clientId,
    leadId: quote.leadId,
    orderId: order.id,
    parentId: quote.id,
    createdBy: userId,
  });
  return { order, purchaseOrder };
}

export const responseInput = z.object({
  accept: z.boolean(),
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(30),
  note: z.string().trim().max(1000).default(""),
  ip: z.string().max(60).default(""),
});

export type QuoteAnswer =
  | { ok: true; accepted: boolean; quote: Document; orderId?: string; purchaseOrder?: Document }
  | { ok: false; reason: "invalid" | "closed" | "expired" };

/** The client's answer from the QR code page (or the team's, on the client's behalf). */
export async function respondToQuote(quoteId: string, raw: unknown, userId: string | null = null): Promise<QuoteAnswer> {
  const parsed = responseInput.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "invalid" };
  const answer = parsed.data;
  return db.transaction(async (tx) => {
    const [quote] = await tx.select().from(documents).where(eq(documents.id, quoteId)).for("update");
    if (!quote || quote.kind !== "quote" || quote.status !== "sent") return { ok: false as const, reason: "closed" as const };
    if (isExpired(quote) && !userId) return { ok: false as const, reason: "expired" as const };
    const [updated] = await tx
      .update(documents)
      .set({
        status: answer.accept ? "accepted" : "declined",
        respondedAt: new Date(),
        response: { name: answer.name, phone: answer.phone, ip: answer.ip, note: answer.note },
        updatedAt: new Date(),
      })
      .where(eq(documents.id, quote.id))
      .returning();
    if (quote.leadId) {
      await tx.update(leads).set({ status: answer.accept ? "won" : "lost", lostReason: answer.accept ? "" : answer.note.slice(0, 300), updatedAt: new Date() }).where(eq(leads.id, quote.leadId));
      await tx.insert(leadActivities).values({ leadId: quote.leadId, userId, body: `Devis ${quote.number} ${answer.accept ? "accepté" : "refusé"} par ${answer.name}` });
    }
    if (!answer.accept) return { ok: true as const, accepted: false, quote: updated };
    const { order, purchaseOrder } = await orderFromQuote(tx, updated, answer, userId);
    await tx.update(documents).set({ orderId: order.id }).where(eq(documents.id, quote.id));
    return { ok: true as const, accepted: true, quote: updated, orderId: order.id, purchaseOrder };
  });
}

/** A signed public contract stands for the client's acceptance of our quote: the order and purchase order follow. */
export async function acceptQuoteForContract(userId: string, quoteId: string): Promise<{ orderId: string } | null> {
  return db.transaction(async (tx) => {
    const [quote] = await tx.select().from(documents).where(eq(documents.id, quoteId)).for("update");
    if (!quote || quote.kind !== "quote" || quote.status !== "sent") return null;
    const client = quote.clientId ? await getClient(quote.clientId) : null;
    const name = client?.name ?? quote.data.buyer.name;
    const [accepted] = await tx
      .update(documents)
      .set({ status: "accepted", respondedAt: new Date(), response: { name, phone: "", ip: "", note: "Marché signé" }, updatedAt: new Date() })
      .where(eq(documents.id, quote.id))
      .returning();
    const { order } = await orderFromQuote(tx, accepted, { name, phone: "" }, userId);
    await tx.update(documents).set({ orderId: order.id }).where(eq(documents.id, quote.id));
    return { orderId: order.id };
  });
}

// ------------------------------------------------------------------ 4. delivery notes, invoices

/** What an order contains, as document lines: the accepted quote's, else from the order's items. */
export async function orderLines(orderId: string) {
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return null;
  const store = await getSettings();
  const docs = await db.select().from(documents).where(and(eq(documents.orderId, orderId), ne(documents.status, "cancelled")));
  const purchaseOrder = docs.find((d) => d.kind === "purchase_order");
  if (purchaseOrder) {
    const { lines, discountPercent, vatExempt, paymentTerms, deliveryTerms } = purchaseOrder.data;
    return { order, docs, lines, discountPercent, vatExempt, paymentTerms, deliveryTerms };
  }
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId)).orderBy(asc(orderItems.name), asc(orderItems.id));
  const ids = items.flatMap((i) => (i.productId ? [i.productId] : []));
  const catalog = ids.length ? await db.select().from(products).where(inArray(products.id, ids)) : [];
  const lines: Line[] = items.map((i) => ({
    productId: i.productId ?? undefined,
    name: i.name,
    quantity: i.quantity,
    unit: catalog.find((p) => p.id === i.productId)?.unit ?? "unité",
    unitHtCents: store.vatExempt ? i.unitCents : htFromTtc(i.unitCents, i.taxType),
    taxRate: store.vatExempt ? 0 : TAX_RATE[i.taxType],
    warrantyMonths: catalog.find((p) => p.id === i.productId)?.warrantyMonths,
  }));
  if (order.deliveryCents) {
    lines.push({ name: "Frais de livraison", quantity: 1, unit: "forfait", unitHtCents: store.vatExempt ? order.deliveryCents : htFromTtc(order.deliveryCents, "TVA_19"), taxRate: store.vatExempt ? 0 : 0.19 });
  }
  return { order, docs, lines, discountPercent: 0, vatExempt: store.vatExempt, paymentTerms: store.paymentTerms, deliveryTerms: store.deliveryTerms };
}

/** Quantities of each order line already on a delivery note. */
export function deliveredQuantities(docs: Document[], lineCount: number, onlyDelivered = false) {
  const done = new Array<number>(lineCount).fill(0);
  for (const doc of docs) {
    if (doc.kind !== "delivery_note" || doc.status === "cancelled" || (onlyDelivered && doc.status !== "delivered")) continue;
    for (const line of doc.data.lines) {
      const i = (line as Line & { orderLine?: number }).orderLine;
      if (i !== undefined && i < lineCount) done[i] += line.quantity;
    }
  }
  return done;
}

export const deliveryInput = z.object({
  date: z.iso.date().optional(), // when it is prepared for another day than today
  lines: z.array(z.object({ index: z.number().int().min(0), quantity: z.number().int().min(0).max(99999), serials: z.array(z.string().trim().max(80)).max(999).default([]) })),
  address: z.string().trim().max(300).default(""),
  driverName: z.string().trim().max(120).default(""),
  driverId: z.string().trim().max(60).default(""),
  vehicle: z.string().trim().max(60).default(""),
});

type OrderSource = NonNullable<Awaited<ReturnType<typeof orderLines>>>;
type NoteLine = Line & { orderLine: number };
type Transport = { address?: string; driverName?: string; driverId?: string; vehicle?: string };

const at = (day?: string) => (day ? `${day}T09:00:00.000Z` : new Date().toISOString());

/** The public contract an order executes, and the client's own number for it, printed on its papers. */
async function tenderOf(marketId: string | null) {
  if (!marketId) return null;
  const [market] = await db.select().from(markets).where(eq(markets.id, marketId));
  return market ?? null;
}
function tenderReference(market: typeof markets.$inferSelect | null): NonNullable<DocumentData["references"]> {
  if (!market?.contractNumber) return [];
  const order = /^BC\b/i.test(market.contractNumber);
  const day = market.contractOn ? ` du ${market.contractOn.split("-").reverse().join("/")}` : "";
  return [{ label: order ? "Bon de commande" : "Marché / contrat", number: `${market.contractNumber.replace(/^BC\s*/i, "")}${day}` }];
}

function deliveryData(source: OrderSource, client: Client | null, store: StoreSettings, lines: NoteLine[], transport: Transport = {}, day?: string, market: typeof markets.$inferSelect | null = null): DocumentData {
  const orderAddress = [source.order.address, source.order.commune, wilayaName(source.order.wilaya)].filter(Boolean).join(", ");
  return {
    issuedAt: at(day),
    seller: sellerParty(store),
    buyer: client ? buyerParty(client) : { name: source.order.company || source.order.customerName, phone: displayPhone(source.order.phone), address: orderAddress },
    lines,
    totals: computeTotals(lines, { discountPercent: source.discountPercent, vatExempt: source.vatExempt }),
    discountPercent: source.discountPercent,
    vatExempt: source.vatExempt,
    delivery: { address: transport.address || orderAddress, driverName: transport.driverName ?? "", driverId: transport.driverId ?? "", vehicle: transport.vehicle ?? "" },
    notes: market ? `Objet :\n${market.title}` : undefined,
    references: market?.contractNumber ? tenderReference(market) : [{ label: "Commande", number: source.docs.find((d) => d.kind === "purchase_order")?.number ?? source.order.reference }],
  };
}

const paperParts = async (source: OrderSource) => Promise.all([source.order.clientId ? getClient(source.order.clientId) : null, getSettings()]);

export async function createDeliveryNote(userId: string, orderId: string, raw: unknown): Promise<Document | null> {
  const parsed = deliveryInput.safeParse(raw);
  const source = parsed.success ? await orderLines(orderId) : null;
  if (!parsed.success || !source || ["cancelled", "returned"].includes(source.order.status)) return null;
  const input = parsed.data;
  const done = deliveredQuantities(source.docs, source.lines.length);
  const lines = input.lines.flatMap((chosen) => {
    const line = source.lines[chosen.index];
    const quantity = Math.min(chosen.quantity, (line?.quantity ?? 0) - (done[chosen.index] ?? 0));
    return line && quantity > 0 ? [{ ...line, quantity, serials: chosen.serials.filter(Boolean).slice(0, quantity), orderLine: chosen.index }] : [];
  });
  if (!lines.length) return null;
  const [client, store] = await paperParts(source);
  const data = deliveryData(source, client, store, lines, input, input.date, await tenderOf(source.order.marketId));
  return db.transaction(async (tx) => {
    const note = await createDocument(tx, { kind: "delivery_note", status: "prepared", data, clientId: source.order.clientId, orderId, createdBy: userId });
    if (source.order.status === "new" || source.order.status === "confirmed") await tx.update(orders).set({ status: "preparing", updatedAt: new Date() }).where(eq(orders.id, orderId));
    await tx.insert(orderEvents).values({ orderId, userId, message: `Bon de livraison ${note.number} préparé` });
    return note;
  });
}

/** Warranties start the day the goods are handed over: one per serial number, one for the rest. */
async function openWarranties(tx: Tx, note: Document): Promise<number> {
  const startsOn = today();
  const covers = note.data.lines.flatMap((line) => {
    if (!line.warrantyMonths) return [];
    const base = { clientId: note.clientId, orderId: note.orderId, documentId: note.id, productId: line.productId ?? null, months: line.warrantyMonths, startsOn, endsOn: addMonths(startsOn, line.warrantyMonths) };
    const serials = line.serials ?? [];
    const rows = serials.map((serial) => ({ ...base, name: line.name, serial }));
    const rest = line.quantity - serials.length;
    if (rest > 0) rows.push({ ...base, name: rest > 1 ? `${rest} × ${line.name}` : line.name, serial: "" });
    return rows;
  });
  if (covers.length) await tx.insert(warranties).values(covers);
  return covers.length;
}

export async function markDelivered(userId: string, noteId: string): Promise<{ note: Document; orderDelivered: boolean } | null> {
  const note = await getDocument(noteId);
  if (!note?.orderId || note.kind !== "delivery_note") return null;
  const source = await orderLines(note.orderId);
  if (!source) return null;
  return db.transaction(async (tx) => {
    const [current] = await tx.select().from(documents).where(eq(documents.id, noteId)).for("update");
    if (current?.status !== "prepared") return null;
    const [delivered] = await tx.update(documents).set({ status: "delivered", updatedAt: new Date() }).where(eq(documents.id, noteId)).returning();
    const opened = await openWarranties(tx, delivered);
    const docs = source.docs.map((d) => (d.id === delivered.id ? delivered : d));
    const done = deliveredQuantities(docs, source.lines.length, true);
    const orderDelivered = source.lines.every((line, i) => done[i] >= line.quantity || line.name === "Frais de livraison");
    if (orderDelivered) await tx.update(orders).set({ status: "delivered", updatedAt: new Date() }).where(eq(orders.id, delivered.orderId!));
    await tx.insert(orderEvents).values({ orderId: delivered.orderId!, userId, message: `${delivered.number} livré${opened ? ` · ${opened} garantie(s) ouverte(s)` : ""}` });
    return { note: delivered, orderDelivered };
  });
}

/**
 * What an order's new status means for its paperwork. Read before the transaction that changes the
 * status, and run inside it.
 *
 * Delivered: the notes on the way are delivered too, anything that left without a note gets one, and
 * the warranties start. Cancelled: pending notes and the purchase order are void. Returned: pending
 * notes are void and the warranties end (those with a claim are kept).
 */
export async function statusFollowUp(orderId: string, to: OrderStatus): Promise<(tx: Tx, userId: string | null) => Promise<void>> {
  if (to === "delivered") {
    const source = await orderLines(orderId);
    if (!source) return async () => {};
    const [client, store] = await paperParts(source);
    return async (tx, userId) => {
      const notes = await tx
        .update(documents)
        .set({ status: "delivered", updatedAt: new Date() })
        .where(and(eq(documents.orderId, orderId), eq(documents.kind, "delivery_note"), eq(documents.status, "prepared")))
        .returning();
      const done = deliveredQuantities(source.docs, source.lines.length);
      const rest = source.lines.flatMap((line, i) => (line.name !== "Frais de livraison" && line.quantity > done[i] ? [{ ...line, quantity: line.quantity - done[i], orderLine: i }] : []));
      if (rest.length) {
        const note = await createDocument(tx, { kind: "delivery_note", status: "delivered", data: deliveryData(source, client, store, rest), clientId: source.order.clientId, orderId, createdBy: userId });
        await tx.insert(orderEvents).values({ orderId, userId, message: `Bon de livraison ${note.number} créé` });
        notes.push(note);
      }
      let opened = 0;
      for (const note of notes) opened += await openWarranties(tx, note);
      if (opened) await tx.insert(orderEvents).values({ orderId, userId, message: `${opened} garantie(s) ouverte(s)` });
    };
  }
  if (to !== "cancelled" && to !== "returned") return async () => {};
  return async (tx) => {
    const pendingNotes = and(eq(documents.kind, "delivery_note"), eq(documents.status, "prepared"));
    const purchaseOrders = and(eq(documents.kind, "purchase_order"), eq(documents.status, "issued"));
    await tx
      .update(documents)
      .set({ status: "cancelled", updatedAt: new Date() })
      .where(and(eq(documents.orderId, orderId), to === "cancelled" ? or(pendingNotes, purchaseOrders) : pendingNotes));
    if (to === "returned") {
      const claimed = tx.select({ id: warrantyClaims.id }).from(warrantyClaims).where(eq(warrantyClaims.warrantyId, warranties.id));
      await tx.delete(warranties).where(and(eq(warranties.orderId, orderId), notExists(claimed)));
    }
  };
}

export const PAYMENT_LABEL: Record<string, string> = { cash: "Espèces", transfer: "Virement bancaire", card: "Carte CIB / Edahabia", ccp: "CCP", baridimob: "BaridiMob", cheque: "Chèque" };

/** One invoice per order; a mistake is corrected with a credit note, never by editing it. */
export async function createInvoice(userId: string, orderId: string, paymentMethod: string, paymentDate?: string, issuedOn?: string): Promise<Document | null> {
  const source = await orderLines(orderId);
  if (!source || source.order.status === "cancelled" || source.order.status === "returned") return null;
  const store = await getSettings();
  const client = source.order.clientId ? await getClient(source.order.clientId) : null;
  const method = paymentMethod in PAYMENT_LABEL ? paymentMethod : "transfer";
  const market = await tenderOf(source.order.marketId);
  return db.transaction(async (tx) => {
    await tx.select({ id: orders.id }).from(orders).where(eq(orders.id, orderId)).for("update");
    const existing = await tx.select().from(documents).where(and(eq(documents.orderId, orderId), eq(documents.kind, "invoice"), ne(documents.status, "cancelled")));
    if (existing.length) return existing[0];
    const notes = source.docs.filter((d) => d.kind === "delivery_note" && d.status !== "cancelled");
    const data: DocumentData = {
      issuedAt: at(issuedOn),
      seller: sellerParty(store),
      buyer: client ? buyerParty(client) : { name: source.order.company || source.order.customerName, phone: displayPhone(source.order.phone) },
      lines: source.lines,
      totals: computeTotals(source.lines, { discountPercent: source.discountPercent, vatExempt: source.vatExempt, cashStamp: method === "cash" && store.stampOnCash }),
      discountPercent: source.discountPercent,
      vatExempt: source.vatExempt,
      paymentMethod: PAYMENT_LABEL[method],
      // A public contract is paid later, by mandate: no payment date is claimed on its invoice.
      paymentDate: /^\d{4}-\d{2}-\d{2}$/.test(paymentDate ?? "") ? paymentDate : market ? undefined : today(),
      paymentTerms: source.paymentTerms,
      notes: [market && `Objet :\n${market.title}`, store.documentNote].filter(Boolean).join("\n") || undefined,
      references: [
        ...(market?.contractNumber ? tenderReference(market) : source.docs.filter((d) => d.kind === "purchase_order").map((d) => ({ label: "Bon de commande", number: d.number }))),
        ...notes.map((d) => ({ label: "Bon de livraison", number: d.number })),
      ],
    };
    const invoice = await createDocument(tx, { kind: "invoice", status: "issued", data, clientId: source.order.clientId, orderId, createdBy: userId });
    await tx.insert(orderEvents).values({ orderId, userId, message: `Facture ${invoice.number} émise` });
    return invoice;
  });
}

export async function cancelInvoice(userId: string, invoiceId: string): Promise<Document | null> {
  return db.transaction(async (tx) => {
    const [invoice] = await tx.select().from(documents).where(eq(documents.id, invoiceId)).for("update");
    if (!invoice || invoice.kind !== "invoice" || invoice.status !== "issued") return null;
    await tx.update(documents).set({ status: "cancelled", updatedAt: new Date() }).where(eq(documents.id, invoice.id));
    const credit = await createDocument(tx, {
      kind: "credit_note",
      status: "issued",
      data: { ...invoice.data, issuedAt: new Date().toISOString(), references: [{ label: "Annule la facture", number: invoice.number }] },
      clientId: invoice.clientId,
      orderId: invoice.orderId,
      parentId: invoice.id,
      createdBy: userId,
    });
    if (invoice.orderId) await tx.insert(orderEvents).values({ orderId: invoice.orderId, userId, message: `Facture ${invoice.number} annulée par l’avoir ${credit.number}` });
    return credit;
  });
}

/** The purchase order of an order that did not come from a quote (website or phone). */
export async function createPurchaseOrder(userId: string, orderId: string): Promise<Document | null> {
  const source = await orderLines(orderId);
  if (!source || source.order.status === "cancelled") return null;
  const existing = source.docs.find((d) => d.kind === "purchase_order");
  if (existing) return existing;
  const store = await getSettings();
  const client = source.order.clientId ? await getClient(source.order.clientId) : null;
  const data: DocumentData = {
    issuedAt: new Date().toISOString(),
    seller: sellerParty(store),
    buyer: client ? buyerParty(client) : { name: source.order.company || source.order.customerName, phone: displayPhone(source.order.phone) },
    lines: source.lines,
    totals: computeTotals(source.lines, { vatExempt: source.vatExempt }),
    discountPercent: 0,
    vatExempt: source.vatExempt,
    paymentTerms: source.paymentTerms,
    deliveryTerms: source.deliveryTerms,
    references: [{ label: "Commande", number: source.order.reference }],
  };
  return db.transaction((tx) => createDocument(tx, { kind: "purchase_order", status: "issued", data, clientId: source.order.clientId, orderId, createdBy: userId }));
}
