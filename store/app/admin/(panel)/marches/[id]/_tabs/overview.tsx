import { eq, sql } from "drizzle-orm";
import { Check, Circle, CircleDot } from "lucide-react";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { MARKET_STAGES, purchases } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import type { MarketSales } from "@/lib/market-sales";
import { PATH, PHASES, STAGE, deadlines, derived, nextStage, suggestedStage, type Stage } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { setStage } from "../../actions";
import type { Market } from "./types";

const Advance = ({ id, stage, label, primary }: { id: string; stage: Stage; label: string; primary?: boolean }) => (
  <form action={setStage}>
    <input type="hidden" name="id" value={id} />
    <input type="hidden" name="stage" value={stage} />
    <Submit className={`adm-btn max-w-full !whitespace-normal text-start ${primary ? "adm-btn-primary" : ""}`}>{label}</Submit>
  </form>
);

export async function Overview({ m, sales }: { m: Market; sales: MarketSales }) {
  const [spent] = await db.select({ ht: sql<string>`coalesce(sum(${purchases.htCents}), 0)` }).from(purchases).where(eq(purchases.marketId, m.id));
  const at = PATH.indexOf(m.stage);
  const current = PHASES.find((p) => p.stages.includes(m.stage))!;
  const next = nextStage(m.stage);
  const suggested = suggestedStage(m, { orders: sales.live, invoicedCents: sales.invoicedCents, collectedCents: sales.collectedCents });
  const dates = derived(m);
  const upcoming = deadlines(m, today());
  const contract = m.contractCents || m.offerCents;
  const money: [string, number, string?][] = [
    ["Offre TTC", m.offerCents],
    ["Montant du marché TTC", m.contractCents],
    ["Commandé", sales.orderedCents],
    ["Facturé", sales.invoicedCents, contract ? `${Math.round((sales.invoicedCents * 100) / contract)} %` : undefined],
    ["Encaissé", sales.collectedCents, sales.invoicedCents ? `${Math.round((sales.collectedCents * 100) / sales.invoicedCents)} %` : undefined],
    ["Reste à encaisser", Math.max(0, sales.invoicedCents - sales.collectedCents)],
    ["Achats HT", Number(spent.ht)],
    ["Marge sur achats HT", contract && Number(spent.ht) ? Math.round(contract / 1.19) - Number(spent.ht) : 0],
  ];
  const keyDates: [string, string | null][] = [
    ["Retrait du cahier des charges", m.withdrawBy],
    ["Dépôt des offres", m.submitBy],
    ["Ouverture des plis", m.openingOn],
    ["Fin de validité de l’offre (90 j + préparation)", dates.validUntil],
    ["Attribution provisoire", m.provisionalOn],
    ["Fin du délai de recours", dates.appealEnds],
    ["Attribution définitive", m.finalOn],
    ["Signature du marché", m.contractOn],
    ["Ordre de service", m.serviceOrderOn],
    ["Échéance d’exécution", dates.dueDelivery],
    ["Réception provisoire", m.provisionalReceptionOn],
    ["Fin de la garantie", dates.warrantyEnds],
    ["Réception définitive", m.finalReceptionOn],
  ];

  return (
    <div className="grid items-start gap-5 xl:grid-cols-2">
      <Card title="Avancement" className="xl:col-span-2">
        <ol className="mb-4 grid grid-cols-4 gap-1.5">
          {PHASES.map((phase) => {
            const steps = phase.stages.filter((s) => PATH.includes(s));
            const passed = steps.filter((s) => at >= 0 && PATH.indexOf(s) < at).length + (steps.includes(m.stage) ? 1 : 0);
            return (
              <li key={phase.key}>
                <div className="h-2 overflow-hidden rounded-full bg-black/10">
                  <div className={`h-full ${passed === steps.length && phase !== current ? "bg-emerald-600" : "bg-accent"}`} style={{ width: `${(passed * 100) / steps.length}%` }} />
                </div>
                <p className={`mt-1 text-[0.7rem] leading-tight sm:text-xs ${phase === current ? "font-bold" : "adm-muted"}`}>{phase.label}</p>
              </li>
            );
          })}
        </ol>
        {at < 0 && (
          <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-900">
            {STAGE[m.stage]}
            {m.lossReason && ` : ${m.lossReason}`}
          </p>
        )}
        {at >= 0 && (
          <ol className="mb-4 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-4">
            {current.stages
              .filter((s) => PATH.includes(s))
              .map((s) => {
                const i = PATH.indexOf(s);
                const Icon = i < at ? Check : i === at ? CircleDot : Circle;
                return (
                  <li key={s} className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm ${i === at ? "bg-accent/15 font-bold" : ""}`}>
                    <Icon className={`size-4 shrink-0 ${i < at ? "text-emerald-600" : i === at ? "text-accent" : "text-black/25"}`} />
                    <span>
                      {i + 1}. {STAGE[s]}
                    </span>
                  </li>
                );
              })}
          </ol>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {next && <Advance id={m.id} stage={next} label={`Étape suivante : ${STAGE[next]}`} primary />}
          {suggested && suggested !== next && <Advance id={m.id} stage={suggested} label={`D’après les documents : ${STAGE[suggested]}`} />}
        </div>
        <details className="mt-3">
          <summary className="adm-muted cursor-pointer text-sm font-semibold">Changer d’étape, marquer perdu ou abandonné</summary>
          <form action={setStage} className="mt-3 flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={m.id} />
            <label className="adm-field">
              Étape
              <select name="stage" defaultValue={m.stage} className="adm-input">
                {MARKET_STAGES.map((s) => (
                  <option key={s} value={s}>
                    {STAGE[s]}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field min-w-0 flex-1">
              Raison (si perdu ou abandonné)
              <input name="lossReason" defaultValue={m.lossReason} className="adm-input" />
            </label>
            <Submit className="adm-btn">Mettre à jour</Submit>
          </form>
        </details>
      </Card>

      <Card title="Du marché à l’encaissement">
        <dl className="grid grid-cols-[1fr_auto_3rem] gap-x-4 text-sm">
          {money.map(([label, cents, share]) => (
            <div key={label} className="col-span-3 grid grid-cols-subgrid border-b border-black/5 py-1.5 last:border-0">
              <dt className="adm-muted">{label}</dt>
              <dd className="text-end font-semibold whitespace-nowrap">{cents ? formatDZD(cents) : "—"}</dd>
              <dd className="adm-muted text-end text-xs">{share}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card title="Dates">
        {upcoming.length > 0 && (
          <ul className="mb-3 grid gap-1 rounded-lg bg-sky-50 px-3 py-2 text-sm text-sky-950">
            {upcoming.map((u) => (
              <li key={u.label} className="flex justify-between gap-3">
                <span>{u.label}</span>
                <strong className="whitespace-nowrap">{formatDate(u.date)}</strong>
              </li>
            ))}
          </ul>
        )}
        {keyDates.some(([, d]) => d) ? (
          <dl className="text-sm">
            {keyDates
              .filter(([, d]) => d)
              .map(([label, d]) => (
                <div key={label} className="flex justify-between gap-3 border-b border-black/5 py-1.5 last:border-0">
                  <dt className="adm-muted">{label}</dt>
                  <dd className="font-semibold whitespace-nowrap">{formatDate(d!)}</dd>
                </div>
              ))}
          </dl>
        ) : (
          <Empty>Aucune date saisie.</Empty>
        )}
      </Card>
    </div>
  );
}
