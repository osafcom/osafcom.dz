import { FileText } from "lucide-react";
import { Submit } from "@/components/admin/buttons";
import { Card } from "@/components/admin/ui";
import { priceTotals } from "@/lib/markets";
import { formatDZD, dinarsInput } from "@/lib/money";
import { quoteFromMarket, savePrices } from "../../actions";
import type { Market } from "./types";

export function Prices({ m }: { m: Market }) {
  const totals = priceTotals(m.prices);
  return (
    <div className="grid gap-5">
      <Card title="Bordereau des prix">
        <form action={savePrices} className="grid gap-3">
          <input type="hidden" name="id" value={m.id} />
          <label className="adm-field">
            Une ligne par poste : désignation ; unité ; quantité ; coût unitaire HT ; prix unitaire HT (facultatif)
            <textarea
              name="lines"
              rows={Math.max(6, m.prices.length + 2)}
              defaultValue={m.prices.map((l) => [l.label, l.unit, l.quantity, dinarsInput(l.costCents), dinarsInput(l.priceCents)].join(" ; ")).join("\n")}
              placeholder="Ordinateur portable i5 16 Go ; U ; 10 ; 95000"
              className="adm-input font-mono text-sm"
            />
          </label>
          <div className="flex flex-wrap items-end gap-3">
            <label className="adm-field">
              Marge sur coût (%)
              <input name="margin" inputMode="decimal" defaultValue="25" className="adm-input !w-24" />
            </label>
            <label className="flex items-center gap-2 pb-2 text-sm">
              <input type="checkbox" name="reprice" /> Recalculer tous les prix avec cette marge
            </label>
            <Submit className="adm-btn adm-btn-primary">Calculer</Submit>
          </div>
        </form>
      </Card>
      {m.prices.length > 0 && (
        <Card title="Totaux">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
            {[["Total HT", totals.ht], ["TVA 19 %", totals.vat], ["Total TTC", totals.ttc], ["Coût HT", totals.cost], ["Marge", totals.margin]].map(([k, v]) => (
              <div key={k as string}>
                <dt className="adm-muted text-xs">{k}</dt>
                <dd className="font-bold whitespace-nowrap">{formatDZD(v as number)}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`/admin/marches/${m.id}/bordereau`} target="_blank" className="adm-btn">
              <FileText className="size-4" />
              Imprimer BPU et DQE
            </a>
            <form action={quoteFromMarket}>
              <input type="hidden" name="id" value={m.id} />
              <Submit className="adm-btn">Créer le devis à partir du bordereau</Submit>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}
