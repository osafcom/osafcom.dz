import { Mail } from "lucide-react";
import { Submit } from "@/components/admin/buttons";
import { saveChecklist } from "../../actions";
import type { Market } from "./types";

const Bar = ({ done, total }: { done: number; total: number }) => (
  <div className="h-1.5 overflow-hidden rounded-full bg-black/10">
    <div className={`h-full ${done === total ? "bg-emerald-600" : "bg-accent"}`} style={{ width: `${total ? (done * 100) / total : 0}%` }} />
  </div>
);

export function Files({ m }: { m: Market }) {
  const groups = [...new Set(m.checklist.map((c) => c.group))];
  return (
    <form action={saveChecklist} className="grid gap-3">
      <input type="hidden" name="id" value={m.id} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="adm-muted text-sm">La liste usuelle ; le cahier des charges de cet appel a le dernier mot.</p>
        <a href={`/admin/marches/${m.id}/enveloppes`} target="_blank" className="adm-btn">
          <Mail className="size-4" />
          Étiquettes des enveloppes
        </a>
      </div>
      {groups.map((group) => {
        const items = m.checklist.map((item, i) => ({ item, i })).filter((x) => x.item.group === group);
        const done = items.filter((x) => x.item.done).length;
        return (
          <details key={group} open={done < items.length} className="adm-card p-4">
            <summary className="cursor-pointer">
              <span className="inline-flex w-[calc(100%-1.5rem)] items-center justify-between gap-3 align-middle font-bold">
                {group}
                <span className="adm-muted text-sm">
                  {done}/{items.length}
                </span>
              </span>
              <div className="mt-2">
                <Bar done={done} total={items.length} />
              </div>
            </summary>
            <ul className="mt-2 divide-y divide-black/5">
              {items.map(({ item, i }) => (
                <li key={i} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-2 text-sm">
                  <label className="flex min-w-0 flex-1 items-start gap-2.5">
                    <input type="checkbox" name={`done${i}`} defaultChecked={item.done} className="mt-0.5 size-4 shrink-0" />
                    <span className={item.done ? "text-emerald-800" : ""}>{item.label}</span>
                  </label>
                  <details open={!!item.note} className="text-xs">
                    <summary className="adm-muted cursor-pointer">note</summary>
                    <input name={`note${i}`} defaultValue={item.note} className="adm-input mt-1 !w-56 !py-1 text-xs" aria-label={`Note : ${item.label}`} />
                  </details>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
      <div className="adm-card grid gap-2 p-4 sm:grid-cols-[1fr_2fr]">
        <input name="extraGroup" list="groups" placeholder="Groupe (ex. Offre technique)" className="adm-input" />
        <datalist id="groups">
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <input name="extra" placeholder="Ajouter une pièce demandée par ce cahier des charges" className="adm-input" />
      </div>
      <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer le dossier</Submit>
    </form>
  );
}
