import "server-only";
import { and, asc, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db } from "./db";
import { orders, projects, transactions } from "./db/schema";
import { today } from "./forms";

export const monthFrom = (value: unknown) => (typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : today().slice(0, 7));

export function monthTransactions(month: string) {
  const [year, m] = month.split("-").map(Number);
  const next = `${m === 12 ? year + 1 : year}-${String((m % 12) + 1).padStart(2, "0")}-01`;
  return db
    .select({ tx: transactions, order: orders.reference, project: projects.name })
    .from(transactions)
    .leftJoin(orders, eq(orders.id, transactions.orderId))
    .leftJoin(projects, eq(projects.id, transactions.projectId))
    .where(and(gte(transactions.occurredOn, `${month}-01`), lt(transactions.occurredOn, next)))
    .orderBy(desc(transactions.occurredOn), desc(transactions.createdAt));
}

/** Orders the customer still owes money on (delivered or on the way). */
export function receivables() {
  const paid = sql<string>`coalesce((select sum(case when t.direction = 'in' then t.amount_cents else -t.amount_cents end) from transactions t where t.order_id = ${orders.id} and t.status = 'confirmed'), 0)`;
  return db
    .select({ id: orders.id, reference: orders.reference, customerName: orders.customerName, status: orders.status, totalCents: orders.totalCents, paid })
    .from(orders)
    .where(sql`${orders.status} in ('confirmed', 'preparing', 'shipped', 'delivered') and ${orders.totalCents} > ${paid}`)
    .orderBy(asc(orders.createdAt))
    .limit(100);
}
