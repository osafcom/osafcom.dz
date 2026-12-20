import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty } from "@/components/admin/ui";
import { derived } from "@/lib/markets";
import { formatDate } from "@/lib/forms";
import { formatDZD, dinarsInput } from "@/lib/money";
import { saveResults } from "../../actions";
import { amountValue, type Market } from "./types";

export function Results({ m }: { m: Market }) {
  const ranked = [...m.bidders].sort((a, b) => a.amountCents - b.amountCents);
  const appealEnds = derived(m).appealEnds;
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card title="Ouverture des plis et attribution">
        <form action={saveResults} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={m.id} />
          <label className="adm-field">
            Ouverture des plis
            <input type="date" name="openingOn" defaultValue={m.openingOn ?? ""} className="adm-input" />
          </label>
          <label className="adm-field">
            Notre offre TTC (DA)
            <input name="offer" inputMode="decimal" defaultValue={amountValue(m.offerCents)} className="adm-input" />
          </label>
          <label className="adm-field sm:col-span-2">
            Soumissionnaires, un par ligne : nom ; montant TTC ; note technique
            <textarea name="bidders" rows={5} defaultValue={m.bidders.map((b) => [b.name, dinarsInput(b.amountCents), b.technical ?? ""].join(" ; ")).join("\n")} className="adm-input font-mono text-sm" />
          </label>
          <label className="adm-field">
            Attribution provisoire publiée le
            <input type="date" name="provisionalOn" defaultValue={m.provisionalOn ?? ""} className="adm-input" />
          </label>
          <label className="adm-field">
            Délai de recours (jours)
            <input type="number" name="appealDays" defaultValue={m.appealDays} min={1} max={90} className="adm-input" />
          </label>
          <label className="adm-field">
            Attribution définitive le
            <input type="date" name="finalOn" defaultValue={m.finalOn ?? ""} className="adm-input" />
          </label>
          <div className="self-end">
            <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
          </div>
        </form>
      </Card>
      <Card title="Classement" action={appealEnds && <Badge tone="orange">Recours jusqu’au {formatDate(appealEnds)}</Badge>}>
        {ranked.length === 0 ? (
          <Empty>Saisissez les soumissionnaires annoncés à l’ouverture.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Soumissionnaire</th>
                <th className="!text-end">Montant</th>
                <th className="!text-end">Écart</th>
              </tr>
            </thead>
            <tbody>
              {ranked.map((b, i) => (
                <tr key={i}>
                  <td>{i + 1}</td>
                  <td>
                    {b.name}
                    {b.technical !== null && <span className="adm-muted block text-xs">note technique {b.technical}</span>}
                  </td>
                  <td className="text-end font-semibold whitespace-nowrap">{formatDZD(b.amountCents)}</td>
                  <td className="adm-muted text-end text-xs whitespace-nowrap">{m.offerCents > 0 ? `${b.amountCents >= m.offerCents ? "+" : ""}${Math.round(((b.amountCents - m.offerCents) * 100) / m.offerCents)} %` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
