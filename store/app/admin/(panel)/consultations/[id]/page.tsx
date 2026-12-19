import { asc, eq } from "drizzle-orm";
import { Check } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { consultations, offers, suppliers } from "@/lib/db/schema";
import { isUuid } from "@/lib/forms";
import { formatDZD } from "@/lib/money";
import { addOffer, chooseOffer } from "../actions";

export const metadata: Metadata = { title: "Comparaison d’offres" };

export default async function Comparison({ params, searchParams }: PageProps<"/admin/consultations/[id]">) {
  await requireUser();
  const { id } = await params;
  const [c] = isUuid(id) ? await db.select().from(consultations).where(eq(consultations.id, id)) : [];
  if (!c) notFound();
  const [list, supplierList] = await Promise.all([
    db.select().from(offers).where(eq(offers.consultationId, id)).orderBy(asc(offers.createdAt)),
    db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).orderBy(asc(suppliers.name)),
  ]);
  const total = (prices: (number | null)[]) => c.lines.reduce((s, l, i) => s + (prices[i] ?? 0) * l.quantity, 0);
  const complete = (prices: (number | null)[]) => c.lines.every((_, i) => prices[i] !== null && prices[i] !== undefined);
  const best = c.lines.map((_, i) => Math.min(...list.map((o) => o.prices[i] ?? Infinity)));
  const cheapest = Math.min(...list.filter((o) => complete(o.prices)).map((o) => total(o.prices)), Infinity);
  return (
    <>
      <PageHeader title={c.title} subtitle={`${c.lines.length} ligne(s), ${list.length} offre(s)`} />
      <Flash searchParams={searchParams} />
      <Card title="Comparaison (prix unitaires HT ; le moins cher de chaque ligne en vert)" className="mb-5">
        {list.length === 0 ? (
          <Empty>Ajoutez les offres reçues.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Désignation</th>
                  <th>Qté</th>
                  {list.map((o) => (
                    <th key={o.id} className="!text-end">
                      {o.supplierName}
                      {o.chosen && <Check className="ms-1 inline size-3.5 text-emerald-700" />}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {c.lines.map((l, i) => (
                  <tr key={i}>
                    <td>{l.label}</td>
                    <td className="whitespace-nowrap">
                      {l.quantity} {l.unit}
                    </td>
                    {list.map((o) => (
                      <td key={o.id} className={`whitespace-nowrap text-end ${o.prices[i] === best[i] ? "font-bold text-emerald-700" : ""}`}>
                        {o.prices[i] === null || o.prices[i] === undefined ? "—" : formatDZD(o.prices[i]!)}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="bg-black/[0.03] font-bold">
                  <td colSpan={2}>Total HT</td>
                  {list.map((o) => (
                    <td key={o.id} className={`whitespace-nowrap text-end ${total(o.prices) === cheapest && complete(o.prices) ? "text-emerald-700" : ""}`}>
                      {formatDZD(total(o.prices))}
                      {!complete(o.prices) && <span className="adm-muted block text-xs">incomplète</span>}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td colSpan={2}>Délai</td>
                  {list.map((o) => (
                    <td key={o.id} className="text-end">
                      {o.deliveryDays ? `${o.deliveryDays} j` : "—"}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td colSpan={2}>Retenir</td>
                  {list.map((o) => (
                    <td key={o.id} className="text-end">
                      <form action={chooseOffer}>
                        <input type="hidden" name="id" value={c.id} />
                        <input type="hidden" name="offerId" value={o.id} />
                        <Submit className={`adm-btn !py-1 ${o.chosen ? "adm-btn-dark" : ""}`}>{o.chosen ? "Retenue" : "Choisir"}</Submit>
                      </form>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Ajouter une offre">
        <form action={addOffer} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={c.id} />
          <label className="adm-field">
            Fournisseur
            <select name="supplierId" className="adm-input">
              <option value="">— autre —</option>
              {supplierList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Ou son nom
            <input name="supplierName" className="adm-input" />
          </label>
          {c.lines.map((l, i) => (
            <label key={i} className="adm-field">
              {l.label} — prix unitaire HT (DA)
              <input name={`price${i}`} inputMode="decimal" className="adm-input" />
            </label>
          ))}
          <label className="adm-field">
            Délai de livraison (jours)
            <input type="number" name="deliveryDays" min={0} className="adm-input" />
          </label>
          <label className="adm-field">
            Remarques (garantie, conditions)
            <input name="notes" className="adm-input" />
          </label>
          <div className="sm:col-span-2">
            <Submit className="adm-btn adm-btn-primary">Ajouter l’offre</Submit>
          </div>
        </form>
      </Card>
    </>
  );
}
