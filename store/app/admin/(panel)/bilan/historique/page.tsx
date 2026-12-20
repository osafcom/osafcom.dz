import type { Metadata } from "next";
import Link from "next/link";
import { PrintButton } from "@/components/admin/print-button";
import { Badge, Card, Empty, PageHeader } from "@/components/admin/ui";
import { keyFigures, LEVELS, type Note } from "@/lib/accounting/history";
import { getHistory, loadJournal } from "@/lib/accounting/load";
import { valuesOf } from "@/lib/accounting/social";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/forms";
import { dinarsInput } from "@/lib/money";
import { AccountsTabs } from "../tabs";

export const metadata: Metadata = { title: "Historique & audit" };

const FIGURES = [
  ["capital", "Capital"],
  ["turnover", "Chiffre d’affaires"],
  ["income", "Autres produits"],
  ["charges", "Charges"],
  ["tax", "IBS"],
  ["net", "Résultat net"],
  ["equity", "Capitaux propres"],
  ["cash", "Trésorerie"],
  ["fixed", "Immobilisations"],
  ["total", "Total du bilan"],
] as const;

/** One observation; the text is written in Arabic for the management. */
function Observation({ note }: { note: Note }) {
  return (
    <article className="break-inside-avoid rounded-xl border border-black/10 p-3 text-sm leading-7 sm:p-4" dir="rtl" lang="ar">
      <h3 className="text-base font-extrabold">{note.title}</h3>
      <p className="adm-muted text-xs">
        <bdi dir="ltr">{note.years.join(" · ")}</bdi>
      </p>
      <p className="mt-1 whitespace-pre-line">{note.finding}</p>
      {note.action && (
        <p className="mt-2 whitespace-pre-line">
          <strong>المعالجة: </strong>
          {note.action}
        </p>
      )}
      {note.due && (
        <p className="mt-1 font-bold text-rose-700">
          الأجل: <bdi>{note.due}</bdi>
        </p>
      )}
      {note.basis && <p className="adm-muted mt-1 text-xs">السند: {note.basis}</p>}
    </article>
  );
}

export default async function HistoryPage() {
  await requireUser();
  const [{ facts, accounts, years, entries }, history] = await Promise.all([loadJournal(), getHistory()]);
  const current = Number(facts.today.slice(0, 4));
  const shown = [...new Set([...Object.keys(accounts?.years ?? {}).map(Number), ...years, current])].sort((a, b) => b - a);
  const columns = shown.map((year) => ({ year, filed: !!accounts?.years[year], figures: keyFigures(valuesOf(entries, accounts, year, facts.today)) }));

  return (
    <>
      <PageHeader title="Historique & audit" subtitle="Les exercices depuis la création et les observations de révision">
        <PrintButton />
      </PageHeader>
      <AccountsTabs current="/admin/bilan/historique" />

      <div className="space-y-5">
        {!!history?.milestones.length && (
          <Card title="La société">
            <ol className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              {history.milestones.map((m) => (
                <li key={m.date + m.text} className="contents">
                  <span className="font-bold whitespace-nowrap">{formatDate(m.date)}</span>
                  <span dir="auto">{m.text}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}

        <Card title="Chiffres clés par exercice (DA)">
          <div className="overflow-x-auto">
            <table className="adm-table [&_td]:!px-2 [&_th]:!px-2">
              <thead>
                <tr>
                  <th className="sticky left-0 bg-white">Exercice</th>
                  {columns.map((c) => (
                    <th key={c.year} className="!text-end">
                      <Link href={`/admin/bilan?annee=${c.year}`} className="underline">
                        {c.year}
                      </Link>
                      <span className="block font-normal normal-case">{c.filed ? "déposé" : "provisoire"}</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {FIGURES.map(([key, label]) => (
                  <tr key={key} className={key === "net" || key === "equity" ? "font-bold" : ""}>
                    <td className="sticky left-0 bg-white">{label}</td>
                    {columns.map((c) => (
                      <td key={c.year} className={`whitespace-nowrap text-end ${c.figures[key] < 0 ? "text-rose-700" : ""}`}>
                        {c.figures[key] ? dinarsInput(c.figures[key]) : "—"}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Observations de révision">
          <span id="observations" />
          {history?.intro && (
            <p className="adm-muted mb-3 text-xs" dir="auto">
              {history.intro}
            </p>
          )}
          {!history?.notes.length && <Empty>Aucune observation enregistrée.</Empty>}
          {LEVELS.map(([level, label, tone]) => {
            const notes = history?.notes.filter((n) => n.level === level) ?? [];
            if (!notes.length) return null;
            return (
              <section key={level} className="mt-4 first:mt-0">
                <h3 className="mb-2">
                  <Badge tone={tone}>
                    {label} ({notes.length})
                  </Badge>
                </h3>
                <div className="space-y-3">
                  {notes.map((note) => (
                    <Observation key={note.title} note={note} />
                  ))}
                </div>
              </section>
            );
          })}
        </Card>
      </div>
    </>
  );
}
