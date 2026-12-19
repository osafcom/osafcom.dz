import { Submit } from "@/components/admin/buttons";
import { Card } from "@/components/admin/ui";
import type { MarketSales } from "@/lib/market-sales";
import { saveExecution } from "../../actions";
import { amountValue, type Market } from "./types";

export function Execution({ m, sales }: { m: Market; sales: MarketSales }) {
  const invoices = sales.orders.flatMap((o) => o.docs).filter((d) => d.kind === "invoice" && d.status !== "cancelled");
  const field = (name: string, label: string, type: string, value: string) => (
    <label className="adm-field">
      {label}
      <input name={name} type={type} inputMode={type === "text" && name !== "contractNumber" ? "decimal" : undefined} defaultValue={value} className="adm-input" />
    </label>
  );
  return (
    <form action={saveExecution} className="grid items-start gap-5 xl:grid-cols-2">
      <input type="hidden" name="id" value={m.id} />
      <Card title="Contrat et cautions">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("contractNumber", "N° du marché ou contrat", "text", m.contractNumber)}
          {field("contractOn", "Signé le", "date", m.contractOn ?? "")}
          {field("contract", "Montant TTC (DA)", "text", amountValue(m.contractCents))}
          {field("performance", "Caution de bonne exécution (DA)", "text", amountValue(m.performanceCents))}
          {field("retentionPct", "Retenue de garantie (%)", "number", String(m.retentionPct))}
          {field("warrantyMonths", "Garantie (mois)", "number", String(m.warrantyMonths))}
        </div>
      </Card>
      <Card title="Réalisation et réceptions">
        <div className="grid gap-3 sm:grid-cols-2">
          {field("serviceOrderOn", "Ordre de service le", "date", m.serviceOrderOn ?? "")}
          {field("executionDays", "Délai d’exécution (jours)", "number", String(m.executionDays ?? ""))}
          {field("progress", "Avancement (%)", "number", String(m.progress))}
          {field("provisionalReceptionOn", "Réception provisoire", "date", m.provisionalReceptionOn ?? "")}
          {field("finalReceptionOn", "Réception définitive", "date", m.finalReceptionOn ?? "")}
          <label className="adm-field">
            Facture définitive (4 exemplaires)
            <select name="invoiceId" defaultValue={m.invoiceId ?? ""} className="adm-input">
              <option value="">—</option>
              {invoices.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.number}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Card>
      <Card title="Suivi des travaux, réserves, correspondances" className="xl:col-span-2">
        <textarea name="notes" rows={4} defaultValue={m.notes} className="adm-input w-full" aria-label="Suivi" />
        <Submit className="adm-btn adm-btn-primary mt-3">Enregistrer l’exécution</Submit>
      </Card>
    </form>
  );
}
