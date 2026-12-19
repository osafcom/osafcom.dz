"use server";

import { and, eq, ilike } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { pushOrder, syncErpStatus } from "@/lib/erp";
import { MARKET_PROCEDURES, MARKET_STAGES, clients, markets, orders } from "@/lib/db/schema";
import { acceptQuoteForContract, createInvoice, issueQuote, saveQuote } from "@/lib/documents/flow";
import { amount, int, isoDate, isUuid, oneOf, str, uuidOrNull } from "@/lib/forms";
import { marketSales } from "@/lib/market-sales";
import { CRITERIA, PATH, defaultChecklist } from "@/lib/markets";
import { transitionOrder } from "@/lib/orders";
import { parseDZD } from "@/lib/money";

const idOf = (form: FormData) => {
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/marches");
  return id;
};
const go = (id: string, tab: string, flash = "saved"): never => {
  revalidatePath("/admin", "layout");
  redirect(`/admin/marches/${id}?onglet=${tab}&flash=${flash}`);
};
const load = async (id: string) => {
  const [market] = await db.select().from(markets).where(eq(markets.id, id));
  if (!market) redirect("/admin/marches");
  return market;
};

const basics = (form: FormData) => ({
  title: str(form, "title", 300),
  authority: str(form, "authority", 200),
  reference: str(form, "reference", 80),
  lot: str(form, "lot", 200),
  procedure: oneOf(form, "procedure", MARKET_PROCEDURES, "open_tender"),
  clientId: uuidOrNull(form, "clientId"),
  publishedOn: isoDate(form, "publishedOn"),
  withdrawBy: isoDate(form, "withdrawBy"),
  submitBy: isoDate(form, "submitBy"),
  submitTime: str(form, "submitTime", 10),
  openingOn: isoDate(form, "openingOn"),
  preparationDays: int(form, "preparationDays", 21, 1, 365),
  estimatedCents: amount(form, "estimated") ?? 0,
  guaranteeCents: amount(form, "guarantee") ?? 0,
});

export async function createMarket(form: FormData) {
  const user = await requireUser();
  const values = basics(form);
  if (!values.title || !values.authority) redirect("/admin/marches/nouveau?flash=invalid");
  const [row] = await db.insert(markets).values({ ...values, checklist: defaultChecklist(), createdBy: user.id }).returning({ id: markets.id });
  revalidatePath("/admin", "layout");
  redirect(`/admin/marches/${row.id}?flash=created`);
}

export async function saveBasics(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const values = basics(form);
  if (!values.title || !values.authority) go(id, "infos", "invalid");
  await db.update(markets).set({ ...values, updatedAt: new Date() }).where(eq(markets.id, id));
  go(id, "infos");
}

export async function setStage(form: FormData) {
  await requireUser();
  const id = idOf(form);
  await db.update(markets).set({ stage: oneOf(form, "stage", MARKET_STAGES, "detected"), lossReason: str(form, "lossReason", 500), updatedAt: new Date() }).where(eq(markets.id, id));
  go(id, "suivi");
}

export async function saveScore(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const suitability = Object.fromEntries(CRITERIA.map(([k]) => [k, int(form, k, 0, 0, 5)]));
  await db.update(markets).set({ suitability, updatedAt: new Date() }).where(eq(markets.id, id));
  go(id, "infos");
}

export async function saveChecklist(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const market = await load(id);
  const checklist = market.checklist.map((item, i) => ({ ...item, done: form.get(`done${i}`) === "on", note: str(form, `note${i}`, 300) || undefined }));
  const extra = str(form, "extra", 300);
  if (extra) checklist.push({ group: str(form, "extraGroup", 60) || "Autres pièces", label: extra, done: false, note: undefined });
  await db.update(markets).set({ checklist, updatedAt: new Date() }).where(eq(markets.id, id));
  go(id, "dossier");
}

/** Lines typed or pasted as "designation ; unit ; quantity ; cost HT [; price HT]"; a margin fills missing prices. */
export async function savePrices(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const margin = Math.max(0, Math.min(500, Number(str(form, "margin").replace(",", ".")) || 0)) / 100;
  const reprice = form.get("reprice") === "on";
  const prices = str(form, "lines", 40_000)
    .split("\n")
    .map((row) => row.split(";").map((c) => c.trim()))
    .filter((c) => c[0])
    .map(([label, unit, quantity, cost, price]) => {
      const costCents = parseDZD(cost ?? "") ?? 0;
      const typed = parseDZD(price ?? "");
      return { label: label.slice(0, 400), unit: (unit || "U").slice(0, 30), quantity: Number(String(quantity).replace(",", ".")) || 1, costCents, priceCents: !reprice && typed !== null ? typed : Math.round(costCents * (1 + margin)) };
    });
  const offer = Math.round(prices.reduce((s, l) => s + l.quantity * l.priceCents, 0) * 1.19);
  await db.update(markets).set({ prices, offerCents: offer, updatedAt: new Date() }).where(eq(markets.id, id));
  go(id, "prix");
}

export async function saveResults(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const bidders = str(form, "bidders", 10_000)
    .split("\n")
    .map((row) => row.split(";").map((c) => c.trim()))
    .filter((c) => c[0])
    .map(([name, amountText, technical]) => ({ name: name.slice(0, 200), amountCents: parseDZD(amountText ?? "") ?? 0, technical: technical ? Number(technical.replace(",", ".")) : null }));
  await db
    .update(markets)
    .set({
      bidders,
      openingOn: isoDate(form, "openingOn"),
      provisionalOn: isoDate(form, "provisionalOn"),
      appealDays: int(form, "appealDays", 10, 1, 90),
      finalOn: isoDate(form, "finalOn"),
      offerCents: amount(form, "offer") ?? 0,
      updatedAt: new Date(),
    })
    .where(eq(markets.id, id));
  go(id, "resultats");
}

export async function saveExecution(form: FormData) {
  await requireUser();
  const id = idOf(form);
  await db
    .update(markets)
    .set({
      contractNumber: str(form, "contractNumber", 80),
      contractOn: isoDate(form, "contractOn"),
      contractCents: amount(form, "contract") ?? 0,
      performanceCents: amount(form, "performance") ?? 0,
      retentionPct: int(form, "retentionPct", 0, 0, 20),
      serviceOrderOn: isoDate(form, "serviceOrderOn"),
      executionDays: int(form, "executionDays", 0, 0, 3650) || null,
      progress: int(form, "progress", 0, 0, 100),
      provisionalReceptionOn: isoDate(form, "provisionalReceptionOn"),
      warrantyMonths: int(form, "warrantyMonths", 12, 0, 120),
      finalReceptionOn: isoDate(form, "finalReceptionOn"),
      invoiceId: uuidOrNull(form, "invoiceId"),
      notes: str(form, "notes", 8000),
      updatedAt: new Date(),
    })
    .where(eq(markets.id, id));
  go(id, "execution");
}

export async function deleteMarket(form: FormData) {
  await requireOwner();
  const id = idOf(form);
  await db.delete(markets).where(eq(markets.id, id));
  revalidatePath("/admin", "layout");
  redirect("/admin/marches?flash=deleted");
}

/** A draft quote with the lines of the price schedule, linked to the tender. */
async function draftQuote(userId: string, market: typeof markets.$inferSelect) {
  if (!market.prices.length) return null;
  let clientId = market.clientId;
  if (!clientId) {
    const [known] = await db.select().from(clients).where(ilike(clients.name, market.authority)).limit(1);
    clientId = known?.id ?? (await db.insert(clients).values({ name: market.authority, type: "public" }).returning({ id: clients.id }))[0].id;
    await db.update(markets).set({ clientId }).where(eq(markets.id, market.id));
  }
  return saveQuote(userId, {
    clientId,
    marketId: market.id,
    lines: market.prices.map((l) => ({ name: l.label.slice(0, 300), quantity: Math.max(1, Math.round(l.quantity)), unit: l.unit, unitHtCents: l.priceCents, taxRate: 0.19 })),
    notes: `Objet : ${market.title}${market.lot ? ` — ${market.lot}` : ""}${market.reference ? ` (avis ${market.reference})` : ""}`,
  });
}

/** A Hub quote from the price schedule, so that the order, delivery notes and invoice match it exactly. */
export async function quoteFromMarket(form: FormData) {
  const user = await requireUser();
  const id = idOf(form);
  const quote = await draftQuote(user.id, await load(id));
  if (!quote) return go(id, "prix", "noprices");
  revalidatePath("/admin", "layout");
  redirect(`/admin/devis/${quote.id}?flash=created`);
}

/** The contract is signed: the tender's quote (or one made from the price schedule) becomes the order. */
export async function orderForMarket(form: FormData) {
  const user = await requireUser();
  const id = idOf(form);
  const market = await load(id);
  const { quotes, live } = (await marketSales(id))(id);
  if (live) return go(id, "ventes");
  let quote = quotes.find((q) => q.status === "sent") ?? quotes.find((q) => q.status === "draft") ?? (await draftQuote(user.id, market));
  if (!quote) return go(id, "ventes", "noprices");
  if (quote.status === "draft") quote = await issueQuote(user.id, quote.id);
  const made = quote && (await acceptQuoteForContract(user.id, quote.id));
  if (!made) return go(id, "ventes", "invalid");
  // A signed contract needs no confirmation by phone.
  await transitionOrder(made.orderId, "confirmed", user.id);
  await pushOrder(made.orderId, user.id);
  await syncErpStatus(made.orderId, user.id);
  await db
    .update(markets)
    .set({ ...(PATH.indexOf(market.stage) < PATH.indexOf("contract") && { stage: "contract" }), contractCents: market.contractCents || quote!.totalCents, updatedAt: new Date() })
    .where(eq(markets.id, id));
  return go(id, "ventes", "ordered");
}

export async function invoiceOrder(form: FormData) {
  const user = await requireUser();
  const id = idOf(form);
  const orderId = str(form, "orderId");
  const [order] = isUuid(orderId) ? await db.select({ id: orders.id }).from(orders).where(and(eq(orders.id, orderId), eq(orders.marketId, id))) : [];
  const invoice = order ? await createInvoice(user.id, order.id, "transfer") : null;
  go(id, "ventes", invoice ? "invoiced" : "invalid");
}

/** Links an existing order (and so its delivery notes, invoices and payments) to a tender, from either side. */
export async function attachOrder(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const orderId = str(form, "orderId");
  if (isUuid(orderId)) {
    const [order] = await db.update(orders).set({ marketId: id, updatedAt: new Date() }).where(eq(orders.id, orderId)).returning({ clientId: orders.clientId });
    const market = await load(id);
    if (order?.clientId && !market.clientId) await db.update(markets).set({ clientId: order.clientId }).where(eq(markets.id, id));
  }
  revalidatePath("/admin", "layout");
  redirect(str(form, "from") === "order" ? `/admin/commandes/${orderId}?flash=attached` : `/admin/marches/${id}?onglet=ventes&flash=attached`);
}

export async function detachOrder(form: FormData) {
  await requireUser();
  const id = idOf(form);
  const orderId = str(form, "orderId");
  if (isUuid(orderId)) await db.update(orders).set({ marketId: null, updatedAt: new Date() }).where(and(eq(orders.id, orderId), eq(orders.marketId, id)));
  revalidatePath("/admin", "layout");
  redirect(str(form, "from") === "order" ? `/admin/commandes/${orderId}?flash=detached` : `/admin/marches/${id}?onglet=ventes&flash=detached`);
}
