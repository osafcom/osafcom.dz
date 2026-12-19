import { desc } from "drizzle-orm";
import { CalendarClock, Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bars, StatBlock } from "@/components/admin/charts";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { marketSales } from "@/lib/market-sales";
import { PHASES, RUNNING_STAGES, STAGE, WON_STAGES, deadlines, phaseOf } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { share, tally } from "@/lib/stats/compute";

export const metadata: Metadata = { title: "Marchés publics" };

type Row = typeof markets.$inferSelect;
const tone = (m: Row) => (m.stage === "lost" || m.stage === "abandoned" ? "gray" : phaseOf(m.stage).key === "execution" || m.stage === "closed" ? "green" : phaseOf(m.stage).key === "attribution" ? "blue" : "orange");
const amountOf = (m: Row) => m.contractCents || m.offerCents || m.estimatedCents;
const money = (cents: number) => (cents ? formatDZD(cents) : "—");

export default async function Markets({ searchParams }: PageProps<"/admin/marches">) {
  await requireUser();
  const day = today();
  const search = await searchParams;
  const phase = PHASES.find((p) => p.key === search.phase)?.key;
  const q = typeof search.q === "string" ? search.q.trim() : "";
  const [rows, salesOf] = await Promise.all([db.select().from(markets).orderBy(desc(markets.createdAt)), marketSales()]);
  const found = rows.filter((m) => !q || [m.title, m.authority, m.reference, m.contractNumber, m.lot].join(" ").toLocaleLowerCase("fr").includes(q.toLocaleLowerCase("fr")));
  const groups = PHASES.filter((p) => !phase || p.key === phase)
    .map((p) => ({ ...p, rows: found.filter((m) => p.stages.includes(m.stage)) }))
    .filter((g) => g.rows.length);
  const upcoming = rows.flatMap((m) => deadlines(m, day).map((d) => ({ ...d, m }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  const inPhase = (key: string) => rows.filter((m) => phaseOf(m.stage).key === key);
  const sum = (list: Row[]) => list.reduce((s, m) => s + amountOf(m), 0);
  const won = rows.filter((m) => WON_STAGES.includes(m.stage));
  const lost = rows.filter((m) => m.stage === "lost");
  const owed = rows.reduce((s, m) => s + Math.max(0, salesOf(m.id).invoicedCents - salesOf(m.id).collectedCents), 0);
  const href = (key?: string) => `/admin/marches?${new URLSearchParams({ ...(key && { phase: key }), ...(q && { q }) })}`;

  return (
    <>
      <PageHeader title="Marchés publics" subtitle="Du repérage de l’annonce à l’encaissement.">
        <Link href="/admin/marches/nouveau" className="adm-btn adm-btn-primary">
          <Plus className="size-4" />
          Nouvel appel d’offres
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <StatBlock
        tiles={[
          { label: "En préparation", value: inPhase("preparation").length, hint: formatDZD(sum(inPhase("preparation"))) },
          { label: "En attente d’attribution", value: inPhase("attribution").length, hint: formatDZD(sum(inPhase("attribution"))) },
          { label: "En exécution", value: rows.filter((m) => RUNNING_STAGES.includes(m.stage)).length, hint: formatDZD(sum(rows.filter((m) => RUNNING_STAGES.includes(m.stage)))) },
          { label: "Reste à encaisser", value: formatDZD(owed), hint: share(won.length, won.length + lost.length) === null ? undefined : `${share(won.length, won.length + lost.length)} % de réussite` },
        ]}
        figures={[
          { title: "Par étape", chart: <Bars items={tally(rows, (m) => STAGE[m.stage])} /> },
          { title: "Montants gagnés par service contractant", chart: <Bars items={tally(won, (m) => m.authority, amountOf)} format={formatDZD} /> },
          { title: "Raisons des pertes", chart: <Bars items={tally(lost, (m) => m.lossReason || "Non précisée")} /> },
        ]}
      />
      {upcoming.length > 0 && (
        <Card title="Prochaines échéances" className="mb-5">
          <ul className="divide-y divide-black/5 text-sm">
            {upcoming.map((u, i) => (
              <li key={i} className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-0.5 py-2 sm:grid-cols-[7rem_16rem_1fr]">
                <strong className="flex items-center gap-2 whitespace-nowrap">
                  <CalendarClock className="size-4 text-accent" />
                  {formatDate(u.date)}
                </strong>
                <span>{u.label}</span>
                <Link href={`/admin/marches/${u.m.id}`} className="col-span-2 truncate hover:text-accent sm:col-span-1">
                  {u.m.authority} — {u.m.title}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-3">
        <nav aria-label="Phases" className="flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-black/10 bg-white p-1">
          {[{ key: undefined, label: "Tous", n: rows.length }, ...PHASES.map((p) => ({ key: p.key, label: p.label, n: inPhase(p.key).length }))].map((t) => (
            <Link key={t.label} href={href(t.key)} scroll={false} aria-current={phase === t.key ? "page" : undefined} className="whitespace-nowrap rounded-xl px-3 py-1.5 text-sm font-semibold text-black/60 hover:bg-black/5 aria-[current=page]:bg-coal aria-[current=page]:text-white">
              {t.label} <span className="opacity-60">{t.n}</span>
            </Link>
          ))}
        </nav>
        <form className="relative ms-auto w-full sm:w-72">
          {phase && <input type="hidden" name="phase" value={phase} />}
          <Search className="adm-muted pointer-events-none absolute start-3 top-3 size-4" />
          <input name="q" defaultValue={q} placeholder="Objet, organisme, numéro…" className="adm-input w-full !ps-9" aria-label="Rechercher un marché" />
        </form>
      </div>

      {groups.length === 0 ? (
        <Card>
          <Empty>{rows.length === 0 ? "Aucun appel d’offres suivi. Ajoutez le premier." : "Aucun marché ne correspond."}</Empty>
        </Card>
      ) : (
        <Table head={[<span key="m">Marché</span>, "Étape", "Échéance", "Montant", "Facturé", "Encaissé"]}>
          {groups.flatMap((group) => [
            <tr key={group.key} className="bg-black/[0.04]">
              <td colSpan={6} className="text-sm font-bold">
                {group.label} · {group.rows.length} <span className="adm-muted font-normal">— {formatDZD(sum(group.rows))}</span>
              </td>
            </tr>,
            ...group.rows.map((m) => {
              const sales = salesOf(m.id);
              const next = deadlines(m, day)[0];
              return (
                <tr key={m.id}>
                  <td>
                    <Link href={`/admin/marches/${m.id}`} className="font-semibold hover:text-accent">
                      {m.title}
                    </Link>
                    <span className="adm-muted block text-xs">{[m.authority, m.lot, m.contractNumber || m.reference].filter(Boolean).join(" · ")}</span>
                  </td>
                  <td>
                    <Badge tone={tone(m)}>{STAGE[m.stage]}</Badge>
                  </td>
                  <td className="whitespace-nowrap">
                    {next ? (
                      <>
                        {formatDate(next.date)}
                        <span className="adm-muted block text-xs">{next.label}</span>
                      </>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="font-semibold whitespace-nowrap">{money(amountOf(m))}</td>
                  <td className="whitespace-nowrap">{money(sales.invoicedCents)}</td>
                  <td className={`whitespace-nowrap ${sales.invoicedCents === 0 ? "" : sales.invoicedCents > sales.collectedCents ? "text-rose-700" : "text-emerald-700"}`}>{money(sales.collectedCents)}</td>
                </tr>
              );
            }),
          ])}
        </Table>
      )}
    </>
  );
}
