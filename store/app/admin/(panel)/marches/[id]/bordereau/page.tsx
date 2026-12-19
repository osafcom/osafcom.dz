import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { amountInWords } from "@/lib/documents/words";
import { isUuid } from "@/lib/forms";
import { priceTotals } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "BPU et DQE" };

/** The unit price schedule (figures and words) and the quantity estimate, to print and sign. */
export default async function Schedule({ params }: PageProps<"/admin/marches/[id]/bordereau">) {
  await requireUser();
  const { id } = await params;
  const [m] = isUuid(id) ? await db.select().from(markets).where(eq(markets.id, id)) : [];
  if (!m) notFound();
  const store = await getSettings();
  const totals = priceTotals(m.prices);
  const head = (title: string) => (
    <header className="mb-4">
      <p className="font-bold">{store.legalName}</p>
      <p className="adm-muted text-sm">
        {m.authority} — {m.title}
        {m.lot && ` — ${m.lot}`}
      </p>
      <h2 className="mt-3 text-center text-xl font-black uppercase">{title}</h2>
    </header>
  );
  return (
    <div className="grid gap-6">
      <div className="no-print flex justify-end">
        <PrintButton />
      </div>
      {m.prices.length === 0 && <p className="adm-muted">Saisissez d’abord le bordereau des prix.</p>}
      <section className="adm-card break-after-page p-6">
        {head("Bordereau des prix unitaires (BPU)")}
        <table className="adm-table">
          <thead>
            <tr>
              <th>N°</th>
              <th>Désignation</th>
              <th>Unité</th>
              <th className="!text-end">Prix unitaire HT en chiffres</th>
              <th>Prix unitaire HT en lettres</th>
            </tr>
          </thead>
          <tbody>
            {m.prices.map((l, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{l.label}</td>
                <td>{l.unit}</td>
                <td className="whitespace-nowrap text-end">{formatDZD(l.priceCents)}</td>
                <td className="text-sm">{amountInWords(l.priceCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-10 text-end text-sm">Lu et accepté, le soumissionnaire (cachet et signature)</p>
      </section>
      <section className="adm-card p-6">
        {head("Détail quantitatif et estimatif (DQE)")}
        <table className="adm-table">
          <thead>
            <tr>
              <th>N°</th>
              <th>Désignation</th>
              <th>Unité</th>
              <th className="!text-end">Quantité</th>
              <th className="!text-end">Prix unitaire HT</th>
              <th className="!text-end">Montant HT</th>
            </tr>
          </thead>
          <tbody>
            {m.prices.map((l, i) => (
              <tr key={i}>
                <td>{i + 1}</td>
                <td>{l.label}</td>
                <td>{l.unit}</td>
                <td className="text-end">{l.quantity}</td>
                <td className="whitespace-nowrap text-end">{formatDZD(l.priceCents)}</td>
                <td className="whitespace-nowrap text-end">{formatDZD(l.priceCents * l.quantity)}</td>
              </tr>
            ))}
            {[["Total HT", totals.ht], ["TVA 19 %", totals.vat], ["Total TTC", totals.ttc]].map(([k, v]) => (
              <tr key={k as string} className="font-bold">
                <td colSpan={5} className="text-end">
                  {k}
                </td>
                <td className="whitespace-nowrap text-end">{formatDZD(v as number)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-4 text-sm">Arrêté le présent détail à la somme de : {amountInWords(totals.ttc)} toutes taxes comprises.</p>
        <p className="mt-10 text-end text-sm">Le soumissionnaire (cachet et signature)</p>
      </section>
    </div>
  );
}
