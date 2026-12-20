import { desc, inArray, isNull, notInArray, and } from "drizzle-orm";
import { ClipboardCheck, FileText, Link2, Unlink } from "lucide-react";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { orders } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { DOC_STATUS, ORDER_STATUS } from "@/lib/labels";
import type { MarketOrder, MarketSales } from "@/lib/market-sales";
import { formatDZD } from "@/lib/money";
import { attachOrder, detachOrder, invoiceOrder, orderForMarket, quoteFromMarket } from "../../actions";
import type { Market } from "./types";

const DEAD = ["cancelled", "returned"];

const Pdf = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <a href={`/admin/documents/${id}/pdf`} target="_blank" rel="noopener" className="font-mono text-xs font-semibold hover:text-accent">
    {children}
  </a>
);

/** One link of the chain: quote → order → delivery → invoice → money. */
const Step = ({ label, done, children }: { label: string; done: boolean; children: React.ReactNode }) => (
  <div className={`rounded-xl border p-2.5 ${done ? "border-emerald-200 bg-emerald-50/60" : "border-black/10"}`}>
    <p className="adm-muted mb-1 text-[0.68rem] font-semibold tracking-wide uppercase">{label}</p>
    <div className="grid gap-0.5 text-sm">{children}</div>
  </div>
);

function OrderChain({ m, row }: { m: Market; row: MarketOrder }) {
  const { order, docs, invoicedCents, collectedCents } = row;
  const alive = !DEAD.includes(order.status);
  const of = (kind: string) => docs.filter((d) => d.kind === kind && d.status !== "cancelled");
  const notes = of("delivery_note");
  const invoices = of("invoice");
  const remaining = order.totalCents - collectedCents;
  const open = `/admin/commandes/${order.id}`;
  return (
    <li className="rounded-2xl border border-black/10 p-3">
      <div className="mb-2.5 flex flex-wrap items-center gap-2">
        <Link href={open} className="font-semibold hover:text-accent">
          {order.reference}
        </Link>
        <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
        <span className="adm-muted text-xs">{formatDate(order.createdAt)}</span>
        <strong className="ms-auto whitespace-nowrap">{formatDZD(order.totalCents)}</strong>
      </div>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Step label="Bon de commande" done={of("purchase_order").length > 0}>
          {of("purchase_order").map((d) => (
            <Pdf key={d.id} id={d.id}>
              {d.number}
            </Pdf>
          ))}
          {of("purchase_order").length === 0 && <span className="adm-muted">—</span>}
        </Step>
        <Step label="Livraison" done={notes.some((d) => d.status === "delivered")}>
          {notes.map((d) => (
            <span key={d.id} className="flex flex-wrap items-center gap-1.5">
              <Pdf id={d.id}>{d.number}</Pdf>
              <span className="adm-muted text-xs">{DOC_STATUS[d.status].label}</span>
            </span>
          ))}
          {notes.length === 0 &&
            (alive ? (
              <Link href={open} className="font-semibold text-accent">
                Préparer
              </Link>
            ) : (
              <span className="adm-muted">—</span>
            ))}
        </Step>
        <Step label="Facture" done={invoices.length > 0}>
          {invoices.map((d) => (
            <span key={d.id} className="flex flex-wrap items-center gap-1.5">
              <Pdf id={d.id}>{d.number}</Pdf>
              {m.invoiceId === d.id && <Badge tone="purple">définitive</Badge>}
            </span>
          ))}
          {invoices.length === 0 &&
            (alive ? (
              <form action={invoiceOrder}>
                <input type="hidden" name="id" value={m.id} />
                <input type="hidden" name="orderId" value={order.id} />
                <Submit className="font-semibold text-accent" confirm="Émettre la facture de cette commande ? Une facture ne se modifie plus.">
                  Créer la facture
                </Submit>
              </form>
            ) : (
              <span className="adm-muted">—</span>
            ))}
        </Step>
        <Step label="Encaissement" done={invoicedCents > 0 && collectedCents >= invoicedCents}>
          <span className="font-semibold whitespace-nowrap">{collectedCents ? formatDZD(collectedCents) : "—"}</span>
          {alive && remaining > 0 && (
            <Link href={open} className="font-semibold text-accent">
              Encaisser {formatDZD(remaining)}
            </Link>
          )}
        </Step>
      </div>
      <form action={detachOrder} className="mt-2 text-end">
        <input type="hidden" name="id" value={m.id} />
        <input type="hidden" name="orderId" value={order.id} />
        <Submit className="adm-muted inline-flex items-center gap-1 text-xs hover:text-rose-700" confirm="Détacher cette commande du marché ? Elle reste dans les ventes.">
          <Unlink className="size-3" />
          Détacher
        </Submit>
      </form>
    </li>
  );
}

export async function Sales({ m, sales }: { m: Market; sales: MarketSales }) {
  const free = await db
    .select({ id: orders.id, reference: orders.reference, customerName: orders.customerName, company: orders.company, totalCents: orders.totalCents, clientId: orders.clientId })
    .from(orders)
    .where(and(isNull(orders.marketId), notInArray(orders.status, ["cancelled", "returned"])))
    .orderBy(desc(orders.createdAt))
    .limit(200);
  // The authority's own orders first.
  const choices = [...free].sort((a, b) => Number(b.clientId === m.clientId) - Number(a.clientId === m.clientId));
  const quotes = sales.quotes.filter((q) => !q.orderId);
  return (
    <div className="grid gap-5">
      <Card title="Commandes, livraisons, factures et encaissements">
        {sales.orders.length === 0 ? (
          <Empty>Aucune commande rattachée. À la signature du marché, créez-la depuis le bordereau, ou rattachez une commande existante.</Empty>
        ) : (
          <ul className="grid gap-3">
            {sales.orders.map((row) => (
              <OrderChain key={row.order.id} m={m} row={row} />
            ))}
          </ul>
        )}
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-black/10 pt-4">
          {sales.live > 0 && (
            <a href={`/admin/marches/${m.id}/pv`} target="_blank" className="adm-btn">
              <ClipboardCheck className="size-4" />
              PV de réception
            </a>
          )}
          {!sales.live && (
            <form action={orderForMarket}>
              <input type="hidden" name="id" value={m.id} />
              <Submit className="adm-btn adm-btn-primary" confirm="Le marché est signé : créer la commande et le bon de commande ?">
                {m.procedure === "purchase_order" ? "Bon de commande reçu : créer la commande" : "Marché signé : créer la commande"}
              </Submit>
            </form>
          )}
          {choices.length > 0 && (
            <form action={attachOrder} className="flex min-w-0 flex-1 flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={m.id} />
              <label className="adm-field min-w-0 flex-1">
                Rattacher une commande existante
                <select name="orderId" className="adm-input w-full">
                  {choices.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.reference} · {(o.company || o.customerName).slice(0, 40)} · {formatDZD(o.totalCents)}
                    </option>
                  ))}
                </select>
              </label>
              <Submit className="adm-btn">
                <Link2 className="size-4" />
                Rattacher
              </Submit>
            </form>
          )}
        </div>
      </Card>

      <Card
        title="Devis de ce marché"
        action={
          m.prices.length > 0 && (
            <form action={quoteFromMarket}>
              <input type="hidden" name="id" value={m.id} />
              <Submit className="adm-btn">
                <FileText className="size-4" />
                Nouveau devis depuis le bordereau
              </Submit>
            </form>
          )
        }
      >
        {sales.quotes.length === 0 ? (
          <Empty>Aucun devis. Saisissez le bordereau dans l’onglet Prix, puis créez le devis.</Empty>
        ) : (
          <table className="adm-table">
            <tbody>
              {sales.quotes.map((q) => (
                <tr key={q.id}>
                  <td>
                    <Link href={`/admin/devis/${q.id}`} className="font-mono font-semibold hover:text-accent">
                      {q.number}
                    </Link>
                  </td>
                  <td>
                    <Badge tone={DOC_STATUS[q.status].tone}>{DOC_STATUS[q.status].label}</Badge>
                  </td>
                  <td className="text-end whitespace-nowrap">{formatDZD(q.totalCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {quotes.length > 0 && !sales.live && <p className="adm-muted mt-2 text-xs">À la signature, ce devis devient la commande.</p>}
      </Card>
    </div>
  );
}
