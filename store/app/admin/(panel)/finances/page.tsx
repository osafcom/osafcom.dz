import { asc } from "drizzle-orm";
import { Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Stat, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TX_CATEGORIES, TX_METHODS, projects } from "@/lib/db/schema";
import { monthFrom, monthTransactions, receivables } from "@/lib/finance";
import { formatDate, today } from "@/lib/forms";
import { ORDER_STATUS, TX_CATEGORY, TX_METHOD } from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { addTransaction, cancelTransaction } from "./actions";
import { MoneyStats, PaymentStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Finances" };

export default async function Finances({ searchParams }: PageProps<"/admin/finances">) {
  const user = await requireUser();
  const month = monthFrom((await searchParams).mois);
  const [rows, owed, projectList] = await Promise.all([
    monthTransactions(month),
    receivables(),
    db.select({ id: projects.id, name: projects.name }).from(projects).orderBy(asc(projects.name)),
  ]);

  const live = rows.filter((r) => r.tx.status === "confirmed");
  const total = (direction: "in" | "out") => live.filter((r) => r.tx.direction === direction).reduce((sum, r) => sum + r.tx.amountCents, 0);
  const income = total("in");
  const spent = total("out");
  const owedTotal = owed.reduce((sum, o) => sum + o.totalCents - Number(o.paid), 0);

  return (
    <>
      <PageHeader title="Finances" subtitle="Encaissements et dépenses">
        <form className="flex gap-2">
          <input type="month" name="mois" defaultValue={month} className="adm-input" />
          <button type="submit" className="adm-btn">
            Afficher
          </button>
        </form>
        <a href={`/admin/finances/export?mois=${month}`} className="adm-btn">
          <Download className="size-4" />
          CSV
        </a>
      </PageHeader>
      <Flash searchParams={searchParams} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Entrées" value={formatDZD(income)} />
        <Stat label="Sorties" value={formatDZD(spent)} />
        <Stat label="Solde du mois" value={formatDZD(income - spent)} />
        <Stat label="À encaisser" value={formatDZD(owedTotal)} hint={`${owed.length} commande(s)`} />
      </div>

      <h2 className="adm-h2 mb-3 mt-6">Sur 12 mois</h2>
      <MoneyStats focus="cash" />
      <PaymentStats />

      <Card title="Nouvelle écriture" className="mt-5">
        <p className="adm-muted mb-3 text-xs">Les paiements de G50 et d’IBS s’enregistrent dans la déclaration : ils apparaissent ici automatiquement.</p>
        <form action={addTransaction} className="grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-6">
          <label className="adm-field">
            Sens
            <select name="direction" className="adm-input">
              <option value="out">Dépense</option>
              <option value="in">Encaissement</option>
            </select>
          </label>
          <label className="adm-field">
            Catégorie
            <select name="category" className="adm-input" defaultValue="purchase">
              {TX_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {TX_CATEGORY[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Montant (DA)
            <input name="amount" required inputMode="decimal" className="adm-input" />
          </label>
          <label className="adm-field">
            Moyen
            <select name="method" className="adm-input">
              {TX_METHODS.map((m) => (
                <option key={m} value={m}>
                  {TX_METHOD[m]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Date
            <input name="date" type="date" defaultValue={today()} className="adm-input" />
          </label>
          <label className="adm-field">
            Projet
            <select name="projectId" className="adm-input">
              <option value="">—</option>
              {projectList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field sm:col-span-2 xl:col-span-4">
            Libellé
            <input name="note" className="adm-input" />
          </label>
          <label className="adm-field">
            Référence
            <input name="reference" className="adm-input" />
          </label>
          <Submit className="adm-btn adm-btn-dark">Ajouter</Submit>
        </form>
      </Card>

      <div className="mt-5">
        <Table head={["Date", "Catégorie", "Détail", "Moyen", "Montant", ""]}>
          {rows.map(({ tx, order, project }) => (
            <tr key={tx.id} className={tx.status === "cancelled" ? "opacity-45 line-through" : ""}>
              <td className="whitespace-nowrap">{formatDate(tx.occurredOn)}</td>
              <td>{TX_CATEGORY[tx.category]}</td>
              <td>
                {order && (
                  <Link href={`/admin/commandes/${tx.orderId}`} className="font-mono text-accent">
                    {order}
                  </Link>
                )}{" "}
                {[tx.note, tx.reference, project].filter(Boolean).join(" · ")}
              </td>
              <td>{TX_METHOD[tx.method]}</td>
              <td className={`whitespace-nowrap font-semibold ${tx.direction === "out" ? "text-rose-700" : "text-emerald-700"}`}>
                {tx.direction === "out" ? "−" : "+"}
                {formatDZD(tx.amountCents)}
              </td>
              <td className="text-end">
                {tx.status === "confirmed" && user.role === "owner" && (
                  <form action={cancelTransaction}>
                    <input type="hidden" name="id" value={tx.id} />
                    <input type="hidden" name="month" value={month} />
                    <Submit className="text-xs font-semibold text-rose-700" confirm="Annuler cette écriture ? Elle reste visible, barrée.">
                      Annuler
                    </Submit>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Table>
        {rows.length === 0 && <Empty>Aucune écriture ce mois-ci.</Empty>}
      </div>

      {owed.length > 0 && (
        <Card title="À encaisser" className="mt-5">
          <ul className="divide-y divide-black/5 text-sm">
            {owed.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center gap-3 py-2">
                <Link href={`/admin/commandes/${o.id}`} className="font-mono font-semibold text-accent">
                  {o.reference}
                </Link>
                <span className="flex-1">{o.customerName}</span>
                <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                <strong>{formatDZD(o.totalCents - Number(o.paid))}</strong>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
