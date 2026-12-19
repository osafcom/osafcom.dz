import { and, eq, like } from "drizzle-orm";
import { AlertTriangle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Flash, PageHeader, Stat, Table } from "@/components/admin/ui";
import { declarations, penaltyEstimate, stateOf, type MonthState } from "@/lib/accounting/g50";
import { loadFacts } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents, transactions } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { formatDZD } from "@/lib/money";
import { monthName } from "@/lib/stats/compute";
import { setReceiptDate } from "./actions";

export const metadata: Metadata = { title: "Déclarations G50" };

export const STATE: Record<MonthState, { label: string; tone: "green" | "blue" | "red" | "orange" | "gray" }> = {
  paid: { label: "Payée", tone: "green" },
  filed: { label: "Déposée", tone: "blue" },
  late: { label: "En retard", tone: "red" },
  due: { label: "À déclarer", tone: "orange" },
  open: { label: "Mois en cours", tone: "gray" },
  empty: { label: "Néant", tone: "gray" },
};

export default async function Declarations({ searchParams }: PageProps<"/admin/declarations">) {
  await requireUser();
  const facts = await loadFacts();
  const year = Number((await searchParams).annee) || Number(facts.today.slice(0, 4));
  const all = declarations(facts.sales, facts.purchases, facts.movements, { startMonth: facts.tax.startMonth, openingCreditCents: facts.tax.openingVatCreditCents, until: facts.today });
  const filing = (month: string) => facts.filings.find((f) => f.kind === "g50" && f.period === month);
  const rows = all.filter((d) => d.month.startsWith(String(year)));
  const late = all.filter((d) => stateOf(d, filing(d.month), facts.today) === "late" && d.dueCents + d.stampCents > 0);
  const years = [...new Set(all.map((d) => d.month.slice(0, 4)))];
  const unsure = await db
    .select({ t: transactions, number: documents.number })
    .from(transactions)
    .leftJoin(documents, and(eq(documents.orderId, transactions.orderId), eq(documents.kind, "invoice")))
    .where(like(transactions.note, "%non connue%"));

  return (
    <>
      <PageHeader title="Déclarations G50" subtitle="TVA sur encaissement ; à déposer avant le 20 du mois suivant.">
        {years.map((y) => (
          <Link key={y} href={`/admin/declarations?annee=${y}`} className={`adm-btn ${y === String(year) ? "adm-btn-dark" : ""}`}>
            {y}
          </Link>
        ))}
      </PageHeader>
      <Flash searchParams={searchParams} />

      {late.length > 0 && (
        <div role="alert" className="mb-5 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900">
          <p className="mb-2 flex items-center gap-2 font-bold">
            <AlertTriangle className="size-4" />
            {late.length} déclaration(s) en retard
          </p>
          <ul className="grid gap-1">
            {late.map((d) => (
              <li key={d.month}>
                <Link href={`/admin/declarations/${d.month}`} className="font-semibold underline">
                  {monthName(d.month, true)}
                </Link>
                {` : ${formatDZD(d.dueCents + d.stampCents)} à payer, échéance ${formatDate(d.deadline)} ; pénalités estimées ${formatDZD(penaltyEstimate(d.dueCents, d.deadline, facts.today))}.`}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs">Estimation d’après l’art. 115 du CTCA et l’art. 402 du CIDTA. Déposez une déclaration complémentaire et confirmez le montant avec la recette.</p>
        </div>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label={`TVA collectée ${year}`} value={formatDZD(rows.reduce((s, d) => s + d.collectedCents, 0))} />
        <Stat label={`TVA déductible ${year}`} value={formatDZD(rows.reduce((s, d) => s + d.goodsDeductibleCents + d.assetDeductibleCents, 0))} />
        <Stat label={`TVA à payer ${year}`} value={formatDZD(rows.reduce((s, d) => s + d.dueCents, 0))} />
        <Stat label="Crédit de TVA à reporter" value={formatDZD(all.at(-1)?.creditOutCents ?? 0)} />
      </div>

      <Table head={["Mois", "TVA collectée", "TVA déductible", "À payer", "Échéance", "État"]}>
        {rows.map((d) => {
          const state = STATE[stateOf(d, filing(d.month), facts.today)];
          return (
            <tr key={d.month}>
              <td>
                <Link href={`/admin/declarations/${d.month}`} className="font-semibold capitalize hover:text-accent">
                  {monthName(d.month, true)}
                </Link>
              </td>
              <td>{formatDZD(d.collectedCents)}</td>
              <td>{formatDZD(d.goodsDeductibleCents + d.assetDeductibleCents)}</td>
              <td className="font-semibold">{formatDZD(d.dueCents + d.stampCents)}</td>
              <td>{formatDate(d.deadline)}</td>
              <td>
                <Badge tone={state.tone}>{state.label}</Badge>
              </td>
            </tr>
          );
        })}
      </Table>

      {unsure.length > 0 && (
        <Card title="Dates d’encaissement à confirmer" className="mt-5">
          <p className="adm-muted mb-3 text-sm">Ces encaissements ont repris la date de la facture. La TVA est déclarée dans le mois de l’encaissement réel : corrigez la date.</p>
          <ul className="grid gap-2 text-sm">
            {unsure.map(({ t, number }) => (
              <li key={t.id}>
                <form action={setReceiptDate} className="flex flex-wrap items-center gap-2">
                  <input type="hidden" name="id" value={t.id} />
                  <span className="min-w-0 flex-1">
                    <strong>{number ?? "—"}</strong> · {formatDZD(t.amountCents)}
                  </span>
                  <input type="date" name="date" defaultValue={t.occurredOn} className="adm-input !w-auto" aria-label="Date d’encaissement" />
                  <Submit className="adm-btn">Confirmer</Submit>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
