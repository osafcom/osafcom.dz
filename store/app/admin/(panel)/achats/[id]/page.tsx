import { desc, eq } from "drizzle-orm";
import { FileText, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader, Stat } from "@/components/admin/ui";
import { cashBlocked } from "@/lib/accounting/facts";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { purchases, suppliers, TX_METHODS, transactions } from "@/lib/db/schema";
import { formatDate, isUuid, today } from "@/lib/forms";
import { TX_METHOD } from "@/lib/labels";
import { formatDZD, dinarsInput } from "@/lib/money";
import { deletePurchase, payPurchase } from "../actions";
import { PurchaseForm } from "../form";

export const metadata: Metadata = { title: "Achat" };

export default async function PurchasePage({ params, searchParams }: PageProps<"/admin/achats/[id]">) {
  await requireUser();
  const { id } = await params;
  const [row] = isUuid(id) ? await db.select({ p: purchases, supplier: suppliers.name }).from(purchases).leftJoin(suppliers, eq(suppliers.id, purchases.supplierId)).where(eq(purchases.id, id)) : [];
  if (!row) notFound();
  const p = row.p;
  const payments = await db.select().from(transactions).where(eq(transactions.purchaseId, p.id)).orderBy(desc(transactions.occurredOn));
  const total = p.htCents + p.vatCents + p.stampCents;
  const paid = payments.filter((t) => t.status === "confirmed").reduce((s, t) => s + t.amountCents, 0);
  const blocked = cashBlocked({ ...p, supplier: "" }, payments.map((t) => ({ id: t.id, date: t.occurredOn, direction: t.direction, category: t.category, method: t.method, amountCents: t.amountCents, orderId: null, purchaseId: t.purchaseId, note: "" })));
  return (
    <>
      <PageHeader title={p.label} subtitle={`${row.supplier ?? "Sans fournisseur"}${p.number ? ` · facture ${p.number}` : ""} · ${formatDate(p.date)}`}>
        {p.attachment && (
          <a href={`/admin/achats/${p.id}/piece`} className="adm-btn">
            <FileText className="size-4" />
            Facture PDF
          </a>
        )}
        <form action={deletePurchase}>
          <input type="hidden" name="id" value={p.id} />
          <Submit className="adm-btn adm-btn-danger" confirm="Supprimer cet achat ?">
            <Trash2 className="size-4" />
            Supprimer
          </Submit>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total TTC" value={formatDZD(total)} hint={`HT ${formatDZD(p.htCents)}`} />
        <Stat label="TVA" value={formatDZD(p.vatCents)} hint={!p.deductible ? "non déductible" : blocked ? "perdue : espèces > 1 000 000 DA" : "déductible"} />
        <Stat label="Payé" value={formatDZD(paid)} />
        <Stat label="Reste à payer" value={formatDZD(Math.max(0, total - paid))} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Paiements au fournisseur">
          {payments.length === 0 ? (
            <Empty>Aucun paiement.</Empty>
          ) : (
            <ul className="mb-3 divide-y divide-black/5 text-sm">
              {payments.map((t) => (
                <li key={t.id} className="flex justify-between gap-3 py-2">
                  <span>
                    {formatDate(t.occurredOn)} · {TX_METHOD[t.method]} {t.reference}
                  </span>
                  <strong>{formatDZD(t.amountCents)}</strong>
                </li>
              ))}
            </ul>
          )}
          {paid < total && (
            <form action={payPurchase} className="grid items-end gap-3 sm:grid-cols-2">
              <input type="hidden" name="id" value={p.id} />
              <label className="adm-field">
                Montant (DA)
                <input name="amount" inputMode="decimal" defaultValue={dinarsInput(total - paid)} className="adm-input" />
              </label>
              <label className="adm-field">
                Date
                <input type="date" name="date" defaultValue={today()} className="adm-input" />
              </label>
              <label className="adm-field">
                Mode
                <select name="method" defaultValue="bank" className="adm-input">
                  {TX_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {TX_METHOD[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                Référence (chèque, virement…)
                <input name="reference" className="adm-input" />
              </label>
              <Submit className="adm-btn adm-btn-primary">Enregistrer le paiement</Submit>
            </form>
          )}
        </Card>
        <PurchaseForm purchase={p} />
      </div>
    </>
  );
}
