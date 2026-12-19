import { Trash2 } from "lucide-react";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card } from "@/components/admin/ui";
import { CRITERIA, score } from "@/lib/markets";
import { deleteMarket, saveBasics, saveScore } from "../../actions";
import { BasicsFields } from "../../basics";
import type { Market } from "./types";

export function Info({ m, owner }: { m: Market; owner: boolean }) {
  const points = score(m.suitability);
  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card title="Appel d’offres">
        <form action={saveBasics} className="grid gap-3 sm:grid-cols-2">
          <input type="hidden" name="id" value={m.id} />
          <BasicsFields market={m} />
          <div className="sm:col-span-2">
            <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
          </div>
        </form>
      </Card>
      <div className="grid gap-5">
        <Card title="Participer ? (étude de l’opportunité)" action={points !== null && <Badge tone={points >= 70 ? "green" : points >= 50 ? "orange" : "red"}>{points} % — {points >= 70 ? "Participer" : points >= 50 ? "À discuter" : "Ne pas participer"}</Badge>}>
          <form action={saveScore} className="grid gap-2">
            <input type="hidden" name="id" value={m.id} />
            {CRITERIA.map(([key, label]) => (
              <label key={key} className="grid grid-cols-[1fr_auto] items-center gap-3 text-sm">
                {label}
                <select name={key} defaultValue={String(m.suitability[key] ?? 0)} className="adm-input !w-auto">
                  <option value="0">—</option>
                  {[1, 2, 3, 4, 5].map((v) => (
                    <option key={v} value={v}>
                      {v}/5
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <Submit className="adm-btn justify-self-start">Noter</Submit>
          </form>
        </Card>
        {owner && (
          <form action={deleteMarket}>
            <input type="hidden" name="id" value={m.id} />
            <Submit className="adm-btn adm-btn-danger" confirm="Supprimer ce suivi de marché ? Les commandes, factures et achats restent.">
              <Trash2 className="size-4" />
              Supprimer le suivi
            </Submit>
          </form>
        )}
      </div>
    </div>
  );
}
