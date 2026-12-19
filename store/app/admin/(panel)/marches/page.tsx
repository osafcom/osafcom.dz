import { desc } from "drizzle-orm";
import { CalendarClock, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Bars, StatBlock } from "@/components/admin/charts";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { OPEN_STAGES, RUNNING_STAGES, STAGE, WAITING_STAGES, WON_STAGES, deadlines, score } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { share, tally } from "@/lib/stats/compute";

export const metadata: Metadata = { title: "Marchés publics" };

const tone = (stage: keyof typeof STAGE) => (stage === "lost" || stage === "abandoned" ? "gray" : WON_STAGES.includes(stage) ? "green" : WAITING_STAGES.includes(stage) ? "blue" : "orange");

export default async function Markets({ searchParams }: PageProps<"/admin/marches">) {
  await requireUser();
  const day = today();
  const rows = await db.select().from(markets).orderBy(desc(markets.createdAt));
  const upcoming = rows.flatMap((m) => deadlines(m, day).map((d) => ({ ...d, m }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 12);
  const won = rows.filter((m) => WON_STAGES.includes(m.stage));
  const lost = rows.filter((m) => m.stage === "lost");
  const open = rows.filter((m) => OPEN_STAGES.includes(m.stage));
  const value = (list: typeof rows) => list.reduce((s, m) => s + (m.contractCents || m.offerCents || m.estimatedCents), 0);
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
          { label: "Offres à préparer", value: open.length, hint: formatDZD(value(open)) },
          { label: "En attente de résultat", value: rows.filter((m) => WAITING_STAGES.includes(m.stage)).length },
          { label: "Marchés en cours", value: rows.filter((m) => RUNNING_STAGES.includes(m.stage)).length, hint: formatDZD(value(rows.filter((m) => RUNNING_STAGES.includes(m.stage)))) },
          { label: "Taux de réussite", value: share(won.length, won.length + lost.length) === null ? "—" : `${share(won.length, won.length + lost.length)} %`, hint: `${won.length} gagné(s), ${lost.length} perdu(s)` },
        ]}
        figures={[
          { title: "Par étape", chart: <Bars items={tally(rows, (m) => STAGE[m.stage])} /> },
          { title: "Montants gagnés par service contractant", chart: <Bars items={tally(won, (m) => m.authority, (m) => m.contractCents || m.offerCents)} format={formatDZD} /> },
          { title: "Raisons des pertes", chart: <Bars items={tally(lost, (m) => m.lossReason || "Non précisée")} /> },
        ]}
      />
      <Card title="Prochaines échéances" className="mb-5">
        {upcoming.length === 0 ? (
          <Empty>Aucune échéance à venir.</Empty>
        ) : (
          <ul className="grid gap-2 text-sm">
            {upcoming.map((u, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2">
                <CalendarClock className="size-4 text-accent" />
                <strong className="whitespace-nowrap">{formatDate(u.date)}</strong>
                <span className="adm-muted">{u.label}</span>
                <Link href={`/admin/marches/${u.m.id}`} className="min-w-0 flex-1 truncate hover:text-accent">
                  {u.m.authority} — {u.m.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {rows.length === 0 ? (
        <Card>
          <Empty>Aucun appel d’offres suivi. Ajoutez le premier.</Empty>
        </Card>
      ) : (
        <Table head={["Objet", "Service contractant", "Étape", "Note", "Montant", "Dépôt"]}>
          {rows.map((m) => (
            <tr key={m.id}>
              <td>
                <Link href={`/admin/marches/${m.id}`} className="font-semibold hover:text-accent">
                  {m.title}
                </Link>
                {m.lot && <span className="adm-muted block text-xs">{m.lot}</span>}
              </td>
              <td>{m.authority}</td>
              <td>
                <Badge tone={tone(m.stage)}>{STAGE[m.stage]}</Badge>
              </td>
              <td>{score(m.suitability) === null ? "—" : `${score(m.suitability)} %`}</td>
              <td className="whitespace-nowrap">{formatDZD(m.contractCents || m.offerCents || m.estimatedCents)}</td>
              <td>{m.submitBy ? formatDate(m.submitBy) : "—"}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
