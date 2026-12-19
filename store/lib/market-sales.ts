import "server-only";
import { and, eq, inArray, isNotNull, or } from "drizzle-orm";
import { db } from "./db";
import { documents, orders, transactions } from "./db/schema";

export type MarketOrder = {
  order: typeof orders.$inferSelect;
  docs: (typeof documents.$inferSelect)[];
  invoicedCents: number;
  collectedCents: number;
};
export type MarketSales = {
  quotes: (typeof documents.$inferSelect)[];
  orders: MarketOrder[];
  live: number; // orders not cancelled
  orderedCents: number;
  invoicedCents: number;
  collectedCents: number;
};

const empty = (): MarketSales => ({ quotes: [], orders: [], live: 0, orderedCents: 0, invoicedCents: 0, collectedCents: 0 });
const DEAD = ["cancelled", "returned"];

/** The quotes, orders, documents and money of tenders, from the sales records they are linked to. */
export async function marketSales(marketId?: string): Promise<(id: string) => MarketSales> {
  const rows = await db.select().from(orders).where(marketId ? eq(orders.marketId, marketId) : isNotNull(orders.marketId));
  const ids = rows.map((o) => o.id);
  const quoted = and(eq(documents.kind, "quote"), marketId ? eq(documents.marketId, marketId) : isNotNull(documents.marketId));
  const [docs, money] = await Promise.all([
    db.select().from(documents).where(ids.length ? or(inArray(documents.orderId, ids), quoted) : quoted),
    ids.length ? db.select().from(transactions).where(and(inArray(transactions.orderId, ids), eq(transactions.status, "confirmed"))) : [],
  ]);
  const byMarket = new Map<string, MarketSales>();
  const at = (id: string) => byMarket.get(id) ?? byMarket.set(id, empty()).get(id)!;
  const marketOfOrder = new Map(rows.map((o) => [o.id, o.marketId!]));
  for (const order of rows.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) {
    const mine = docs.filter((d) => d.orderId === order.id);
    const invoicedCents = mine.filter((d) => d.kind === "invoice" && d.status !== "cancelled").reduce((s, d) => s + d.totalCents, 0);
    const collectedCents = money.filter((t) => t.orderId === order.id).reduce((s, t) => s + (t.direction === "in" ? t.amountCents : -t.amountCents), 0);
    const sales = at(order.marketId!);
    sales.orders.push({ order, docs: mine, invoicedCents, collectedCents });
    sales.invoicedCents += invoicedCents;
    sales.collectedCents += collectedCents;
    if (!DEAD.includes(order.status)) {
      sales.live += 1;
      sales.orderedCents += order.totalCents;
    }
  }
  for (const d of docs.filter((x) => x.kind === "quote")) {
    const id = d.marketId ?? (d.orderId ? marketOfOrder.get(d.orderId) : undefined);
    if (id) at(id).quotes.push(d);
  }
  return (id) => byMarket.get(id) ?? empty();
}
