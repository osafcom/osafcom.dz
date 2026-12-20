import "server-only";
import { eq, ne } from "drizzle-orm";
import { cache } from "react";
import { db } from "../db";
import { clients, documents, filings, journalEntries, products, purchases, settings, suppliers, transactions } from "../db/schema";
import { today } from "../forms";
import { dayOf } from "../stats/compute";
import { DEFAULT_TAX, type Nature, type Sale, type TaxSettings } from "./facts";
import type { History } from "./history";
import { ledger } from "./ledger";
import type { FiledAccounts } from "./social";
import { withIbs } from "./statements";

export const getTax = cache(async (): Promise<TaxSettings> => {
  const [row] = await db.select().from(settings).where(eq(settings.key, "tax"));
  return { ...DEFAULT_TAX, ...((row?.value as Partial<TaxSettings>) ?? {}) };
});

/** The accounts already filed: their figures, and the heading lines of the statements. */
export const getAccounts = cache(async (): Promise<FiledAccounts | null> => {
  const [row] = await db.select().from(settings).where(eq(settings.key, "accounts"));
  return (row?.value as FiledAccounts | undefined) ?? null;
});

/** The company's milestones and the review notes on its accounts. */
export const getHistory = cache(async (): Promise<History | null> => {
  const [row] = await db.select().from(settings).where(eq(settings.key, "history"));
  return (row?.value as History | undefined) ?? null;
});

export async function saveTax(patch: Partial<TaxSettings>): Promise<void> {
  const value = { ...(await getTax()), ...patch };
  await db.insert(settings).values({ key: "tax", value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Invoices and credit notes as sales. Without an explicit nature, catalogue goods are goods, the rest services. */
async function loadSales(): Promise<Sale[]> {
  const [rows, clientRows, catalogue] = await Promise.all([
    db.select().from(documents).where(ne(documents.status, "draft")),
    db.select({ id: clients.id, type: clients.type }).from(clients),
    db.select({ id: products.id, kind: products.kind, active: products.active }).from(products),
  ]);
  const publicClient = new Set(clientRows.filter((c) => c.type === "public").map((c) => c.id));
  const goods = new Set(catalogue.filter((p) => p.kind === "product" && p.active).map((p) => p.id));
  return rows
    .filter((d) => d.kind === "invoice" || d.kind === "credit_note")
    .map((d) => {
      const { data } = d;
      const nature: Nature = d.taxNature !== "auto" ? d.taxNature : data.lines.length && data.lines.every((l) => l.productId && goods.has(l.productId)) ? "goods" : "services";
      return {
        id: d.id,
        number: d.number,
        date: dayOf(data.issuedAt),
        client: data.buyer.name,
        publicClient: !!d.clientId && publicClient.has(d.clientId),
        nature,
        taxes: data.totals.taxes,
        htCents: data.totals.htCents,
        vatCents: data.totals.taxCents,
        stampCents: data.totals.stampCents,
        netCents: data.totals.netCents,
        creditOf: d.kind === "credit_note" ? (d.parentId ?? d.id) : undefined,
        cancelled: d.status === "cancelled",
        orderId: d.orderId,
        bookedOn: d.bookedOn ?? undefined,
      };
    });
}

/** Everything accounting and tax are computed from, read once per page. */
export const loadFacts = cache(async () => {
  const [sales, bought, txs, declared, manual, tax] = await Promise.all([
    loadSales(),
    db.select({ purchase: purchases, supplier: suppliers.name }).from(purchases).leftJoin(suppliers, eq(suppliers.id, purchases.supplierId)),
    db.select().from(transactions).where(eq(transactions.status, "confirmed")),
    db.select().from(filings),
    db.select().from(journalEntries),
    getTax(),
  ]);
  return {
    sales,
    purchases: bought.map(({ purchase, supplier }) => ({ ...purchase, supplier: supplier ?? "" })),
    movements: txs.map((t) => ({ id: t.id, date: t.occurredOn, direction: t.direction, category: t.category, method: t.method, amountCents: t.amountCents, orderId: t.orderId, purchaseId: t.purchaseId, filingId: t.filingId, note: t.note })),
    filings: declared,
    manual,
    tax,
    today: today(),
  };
});

/** The journal of every entry, with each year's IBS charge. */
export const loadJournal = cache(async () => {
  const [facts, accounts] = await Promise.all([loadFacts(), getAccounts()]);
  // Once the next year opens with a filed balance sheet, the filed years are summed up in it.
  const closed = Math.max(0, ...Object.keys(accounts?.years ?? {}).map(Number));
  const opened = closed && facts.manual.some((m) => m.opening && m.date === `${closed + 1}-01-01`);
  const raw = ledger(facts).filter((e) => !opened || e.source === "manual" || e.date > `${closed}-12-31`);
  const first = Number((raw[0]?.date ?? facts.today).slice(0, 4));
  const last = Number(facts.today.slice(0, 4));
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return { facts, accounts, years, entries: withIbs(raw, years, facts.tax, facts.purchases, facts.movements, facts.today) };
});
