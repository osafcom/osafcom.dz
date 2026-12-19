import { and, count, desc, eq, ilike, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ORDER_STATUSES, orders, transactions } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { ORDER_STATUS, PAYMENT_STATE } from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { paymentState } from "@/lib/order-status";
import { displayPhone, normalizePhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { OrderStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Commandes" };

const PER_PAGE = 50;

export default async function Orders({ searchParams }: PageProps<"/admin/commandes">) {
  await requireUser();
  const search = await searchParams;
  const status = ORDER_STATUSES.find((s) => s === search.statut);
  const q = String(search.q ?? "").trim().slice(0, 60);
  const erp = search.erp === "failed";
  const page = Math.max(1, Number(search.page) || 1);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const phone = normalizePhone(q);

  const where = and(
    status ? eq(orders.status, status) : undefined,
    erp ? eq(orders.erpState, "failed") : undefined,
    q
      ? or(ilike(orders.reference, like), ilike(orders.customerName, like), ilike(orders.company, like), ilike(orders.phone, like), phone ? eq(orders.phone, phone) : undefined)
      : undefined,
  );

  const paid = db
    .select({
      orderId: transactions.orderId,
      paid: sql<string>`sum(case when ${transactions.direction} = 'in' then ${transactions.amountCents} else -${transactions.amountCents} end)`.as("paid"),
    })
    .from(transactions)
    .where(eq(transactions.status, "confirmed"))
    .groupBy(transactions.orderId)
    .as("payments");

  const [rows, [{ total }], counts] = await Promise.all([
    db
      .select({ order: orders, paid: paid.paid })
      .from(orders)
      .leftJoin(paid, eq(paid.orderId, orders.id))
      .where(where)
      .orderBy(desc(orders.createdAt))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ total: count() }).from(orders).where(where),
    db.select({ status: orders.status, n: count() }).from(orders).groupBy(orders.status),
  ]);
  const all = counts.reduce((sum, c) => sum + c.n, 0);
  const link = (params: Record<string, string>) => {
    const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v));
    return `/admin/commandes${query.size ? `?${query}` : ""}`;
  };

  return (
    <>
      <PageHeader title="Commandes" subtitle={`${all} commande(s) au total`}>
        <form className="flex gap-2">
          {status && <input type="hidden" name="statut" value={status} />}
          <input name="q" defaultValue={q} placeholder="Référence, nom, téléphone" className="adm-input w-60" />
          <button className="adm-btn" type="submit">
            Chercher
          </button>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OrderStats />

      <nav className="mb-4 flex flex-wrap gap-2">
        <Link href={link({ q })} className={`adm-btn ${!status && !erp ? "adm-btn-dark" : ""}`}>
          Toutes
        </Link>
        {ORDER_STATUSES.map((s) => (
          <Link key={s} href={link({ statut: s, q })} className={`adm-btn ${status === s ? "adm-btn-dark" : ""}`}>
            {ORDER_STATUS[s].label}
            <span className="opacity-50">{counts.find((c) => c.status === s)?.n ?? 0}</span>
          </Link>
        ))}
      </nav>

      <Table head={["Référence", "Date", "Client", "Wilaya", "Statut", "Paiement", "Total"]}>
        {rows.map(({ order, paid: amount }) => {
          const state = paymentState(order.totalCents, Number(amount ?? 0));
          return (
            <tr key={order.id}>
              <td>
                <Link href={`/admin/commandes/${order.id}`} className="font-mono font-semibold text-accent">
                  {order.reference}
                </Link>
              </td>
              <td className="adm-muted whitespace-nowrap">{formatDate(order.createdAt, true)}</td>
              <td>
                <div className="font-medium">{order.company || order.customerName}</div>
                {order.company && <div className="adm-muted text-xs">{order.customerName}</div>}
                <div className="adm-muted text-xs">{displayPhone(order.phone)}</div>
              </td>
              <td>{wilayas.find((w) => w.code === order.wilaya)?.fr}</td>
              <td>
                <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
              </td>
              <td>
                <Badge tone={PAYMENT_STATE[state].tone}>{PAYMENT_STATE[state].label}</Badge>
              </td>
              <td className="whitespace-nowrap font-semibold">{formatDZD(order.totalCents)}</td>
            </tr>
          );
        })}
      </Table>
      {rows.length === 0 && <Empty>Aucune commande ici.</Empty>}
      {total > PER_PAGE && (
        <nav className="mt-4 flex items-center justify-center gap-3 text-sm">
          {page > 1 && (
            <Link href={link({ statut: status ?? "", q, page: String(page - 1) })} className="adm-btn">
              Précédent
            </Link>
          )}
          <span className="adm-muted">
            Page {page} / {Math.ceil(total / PER_PAGE)}
          </span>
          {page * PER_PAGE < total && (
            <Link href={link({ statut: status ?? "", q, page: String(page + 1) })} className="adm-btn">
              Suivant
            </Link>
          )}
        </nav>
      )}
    </>
  );
}
