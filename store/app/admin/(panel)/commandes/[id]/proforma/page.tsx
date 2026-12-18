import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/buttons";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/forms";
import { TAX_RATE, formatDZD, htFromTtc } from "@/lib/money";
import { getOrder } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";

export const metadata: Metadata = { title: "Facture proforma" };

export default async function Proforma({ params }: PageProps<"/admin/commandes/[id]/proforma">) {
  await requireUser();
  const found = await getOrder((await params).id);
  if (!found) notFound();
  const { order, items } = found;
  const store = await getSettings();

  const lines = items.map((i) => {
    const unitHt = htFromTtc(i.unitCents, i.taxType);
    return { name: i.name, sku: i.sku, quantity: i.quantity, unitHt, totalHt: htFromTtc(i.totalCents, i.taxType), rate: TAX_RATE[i.taxType], total: i.totalCents };
  });
  if (order.deliveryCents) {
    const ht = htFromTtc(order.deliveryCents, "TVA_19");
    lines.push({ name: "Frais de livraison", sku: "", quantity: 1, unitHt: ht, totalHt: ht, rate: TAX_RATE.TVA_19, total: order.deliveryCents });
  }
  const totalHt = lines.reduce((sum, l) => sum + l.totalHt, 0);
  const taxes = [...new Set(lines.map((l) => l.rate))]
    .filter((rate) => rate > 0)
    .map((rate) => ({ rate, amount: lines.filter((l) => l.rate === rate).reduce((sum, l) => sum + (l.total - l.totalHt), 0) }));

  const legal = [
    ["RC", store.rc],
    ["NIF", store.nif],
    ["NIS", store.nis],
    ["AI", store.ai],
  ].filter(([, v]) => v);

  return (
    <>
      <div className="no-print mb-4 flex justify-between gap-3">
        <Link href={`/admin/commandes/${order.id}`} className="adm-btn">
          Retour
        </Link>
        <PrintButton label="Imprimer / enregistrer en PDF" />
      </div>
      {legal.length === 0 && <p className="no-print mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">Ajoutez le RC et le NIF dans les Réglages : une facture sans eux n’est pas recevable.</p>}

      <article className="adm-card mx-auto max-w-3xl p-8 text-sm print:border-0 print:p-0">
        <header className="flex flex-wrap justify-between gap-6 border-b-2 border-night pb-5">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/osafcom-wordmark.png" alt="OSAFCOM" className="h-6 w-auto" />
            <p className="mt-2 font-semibold">{store.legalName}</p>
            <p>{store.addressFr}</p>
            <p>
              {displayPhone(store.phone)} · {store.email}
            </p>
            {legal.map(([label, value]) => (
              <p key={label}>
                {label} : {value}
              </p>
            ))}
          </div>
          <div className="text-end">
            <h1 className="text-xl font-extrabold uppercase">Facture proforma</h1>
            <p className="font-mono">PF-{order.reference}</p>
            <p>{formatDate(new Date())}</p>
          </div>
        </header>

        <section className="py-4">
          <p className="adm-muted text-xs uppercase">Client</p>
          <p className="font-semibold">{order.company || order.customerName}</p>
          {order.company && <p>À l’attention de {order.customerName}</p>}
          {order.taxId && <p>NIF / RC : {order.taxId}</p>}
          <p>{[order.address, order.commune, wilayas.find((w) => w.code === order.wilaya)?.fr].filter(Boolean).join(", ")}</p>
          <p>{displayPhone(order.phone)}</p>
        </section>

        <table className="adm-table">
          <thead>
            <tr>
              <th>Désignation</th>
              <th>Qté</th>
              <th>P.U. HT</th>
              <th>TVA</th>
              <th>Total HT</th>
            </tr>
          </thead>
          <tbody>
            {lines.map((l, i) => (
              <tr key={i}>
                <td>
                  {l.name}
                  {l.sku && <span className="adm-muted"> ({l.sku})</span>}
                </td>
                <td>{l.quantity}</td>
                <td className="whitespace-nowrap">{formatDZD(l.unitHt)}</td>
                <td>{Math.round(l.rate * 100)} %</td>
                <td className="whitespace-nowrap">{formatDZD(l.totalHt)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <dl className="ms-auto mt-4 grid w-full max-w-xs gap-1">
          <div className="flex justify-between">
            <dt>Total HT</dt>
            <dd>{formatDZD(totalHt)}</dd>
          </div>
          {taxes.map((tax) => (
            <div key={tax.rate} className="flex justify-between">
              <dt>TVA {Math.round(tax.rate * 100)} %</dt>
              <dd>{formatDZD(tax.amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between border-t-2 border-night pt-1 text-base font-extrabold">
            <dt>Total TTC</dt>
            <dd>{formatDZD(order.totalCents)}</dd>
          </div>
        </dl>

        {(store.rib || store.ccp) && (
          <section className="mt-8 border-t pt-3">
            <p className="font-semibold">Règlement</p>
            {store.accountHolder && <p>Titulaire : {store.accountHolder}</p>}
            {store.bankName && <p>Banque : {store.bankName}</p>}
            {store.rib && <p>RIB : {store.rib}</p>}
            {store.ccp && <p>CCP : {store.ccp}</p>}
          </section>
        )}
        <p className="adm-muted mt-6 text-xs">Facture proforma, sans valeur comptable. Prix valables 15 jours, sous réserve de disponibilité.</p>
      </article>
    </>
  );
}
