import { AlertTriangle, Download, FileSpreadsheet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { PrintButton } from "@/components/admin/print-button";
import { TaxSettingsForm } from "@/components/admin/tax-settings";
import { Card, Flash, PageHeader, Stat } from "@/components/admin/ui";
import { exemptYear } from "@/lib/accounting/facts";
import { getHistory, loadJournal } from "@/lib/accounting/load";
import { ASSETS, LIABILITIES, RESULTS, sum, valuesOf, type Row, type YearValues } from "@/lib/accounting/social";
import { ibs } from "@/lib/accounting/statements";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/forms";
import { dinarsInput, formatDZD } from "@/lib/money";
import { recordFiling } from "../declarations/actions";
import { saveAdjustments } from "../ecritures/actions";
import { AccountsTabs } from "./tabs";

export const metadata: Metadata = { title: "Bilan, TCR et IBS" };

const money = (cents: number) => (cents ? formatDZD(cents) : "—");
const net = (v: YearValues) => (k: string) => (v.actif[k]?.[0] ?? 0) - (v.actif[k]?.[1] ?? 0);
const gross = (v: YearValues) => (k: string) => v.actif[k]?.[0] ?? 0;
const amort = (v: YearValues) => (k: string) => v.actif[k]?.[1] ?? 0;
const passif = (v: YearValues) => (k: string) => v.passif[k] ?? 0;
const cdr = (v: YearValues) => (k: string) => v.cdr[k] ?? 0;

/** A statement's table: headings and totals always, other rows when one of their figures is not zero. */
function Statement({ rows, head, figures }: { rows: Row[]; head: React.ReactNode[]; figures: (key: string) => number[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="adm-table">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} className={i ? "!text-end" : ""}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const values = row.head ? [] : figures(row.key);
            if (!row.head && !row.of && !values.some(Boolean)) return null;
            return (
              <tr key={row.key} className={row.of ? "bg-black/[0.03] font-bold" : row.head ? "text-xs font-bold uppercase" : ""}>
                <td>{row.fr}</td>
                {head.slice(1).map((_, i) => (
                  <td key={i} className={`whitespace-nowrap text-end ${i === head.length - 2 ? "adm-muted" : ""}`}>
                    {row.head ? "" : money(values[i])}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default async function Statements({ searchParams }: PageProps<"/admin/bilan">) {
  const user = await requireUser();
  const owner = user.role === "owner";
  const { facts, accounts, years, entries } = await loadJournal();
  const current = Number(facts.today.slice(0, 4));
  const year = Number((await searchParams).annee) || current;
  const notes = (await getHistory())?.notes.filter((n) => n.years.includes(year)).length ?? 0;
  const filed = !!accounts?.years[year];
  const now = valuesOf(entries, accounts, year, facts.today);
  const before = valuesOf(entries, accounts, year - 1, facts.today);
  const tax = ibs(entries, year, facts.tax, facts.purchases, facts.movements);
  const opening = facts.manual.some((m) => m.opening) || !!accounts?.years[current - 1];
  const filing = facts.filings.find((f) => f.kind === "g4" && f.period === String(year));
  const adjust = facts.tax.adjustments[String(year)];
  const instalments = facts.filings.filter((f) => f.kind === "g50" && f.period.startsWith(`${year}-`) && f.paidOn).reduce((s, f) => s + (f.ibsCents ?? 0), 0);
  const revenue = sum(RESULTS, "turnover", cdr(now));
  const beforeTax = sum(RESULTS, "ordinary", cdr(now)) + sum(RESULTS, "extraResult", cdr(now));
  const booked = -(sum(RESULTS, "tax", cdr(now)) + sum(RESULTS, "deferredTax", cdr(now)));
  const balanced = sum(ASSETS, "assets", net(now)) === sum(LIABILITIES, "liabilities", passif(now));
  const shownYears = [...new Set([...Object.keys(accounts?.years ?? {}).map(Number), ...years, current])].sort();
  const end = `${year}-12-31` < facts.today ? `${year}-12-31` : facts.today;

  return (
    <>
      <PageHeader title={`Exercice ${year}`} subtitle={filed ? "Comptes déposés, repris tels quels" : `Au ${formatDate(end)} · présentation SCF`}>
        {shownYears.map((y) => (
          <Link key={y} href={`/admin/bilan?annee=${y}`} className={`adm-btn ${y === year ? "adm-btn-dark" : ""}`}>
            {y}
          </Link>
        ))}
        <a href={`/admin/bilan/comptes-sociaux?annee=${year}`} className="adm-btn adm-btn-primary">
          <FileSpreadsheet className="size-4" />
          Comptes sociaux (Excel)
        </a>
        <PrintButton />
        <a href={`/admin/ecritures/export?annee=${year}`} className="adm-btn">
          <Download className="size-4" />
          Journal CSV
        </a>
      </PageHeader>
      <AccountsTabs current="/admin/bilan" />
      <Flash searchParams={searchParams} />

      {notes > 0 && (
        <p className="no-print mb-4 text-sm">
          <Link href="/admin/bilan/historique#observations" className="font-semibold underline">
            Observations de révision sur {year} : {notes}
          </Link>
        </p>
      )}

      {!opening && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            Le bilan d’ouverture n’est pas saisi. Saisissez-le depuis votre dernier bilan dans{" "}
            <Link href="/admin/ecritures" className="font-semibold underline">
              Écritures
            </Link>
            .
          </span>
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Chiffre d’affaires (facturé)" value={formatDZD(revenue)} hint={`${year - 1} : ${formatDZD(sum(RESULTS, "turnover", cdr(before)))}`} />
        <Stat label="Résultat avant impôt" value={formatDZD(beforeTax)} />
        <Stat label="IBS" value={filed ? formatDZD(booked) : tax.exempt ? "Exonéré" : formatDZD(tax.due)} hint={filed ? "tel que déposé" : tax.exempt ? "label start-up" : `taux ${Math.round(tax.rate * 100)} %`} />
        <Stat label="Résultat net" value={formatDZD(sum(RESULTS, "net", cdr(now)))} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Compte de résultats (TCR)">
          <Statement rows={RESULTS} head={["Rubrique", year, year - 1]} figures={(k) => [sum(RESULTS, k, cdr(now)), sum(RESULTS, k, cdr(before))]} />
        </Card>

        {!filed && (
          <Card title={tax.exempt ? "IBS (G4) — exonération start-up" : "IBS à déclarer (G4, avant le 30 avril)"}>
            <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
              <dt>Résultat comptable avant impôt</dt>
              <dd className="text-end">{formatDZD(tax.accounting)}</dd>
              <dt>Réintégrations (sans facture, espèces &gt; 1 000 000 DA, pénalités, autres)</dt>
              <dd className="text-end">{formatDZD(tax.addBack)}</dd>
              <dt>Déductions et déficits antérieurs</dt>
              <dd className="text-end">{formatDZD(tax.manual.removeCents + tax.manual.deficitCents)}</dd>
              <dt className="font-bold">Résultat fiscal</dt>
              <dd className="text-end font-bold">{formatDZD(tax.taxable)}</dd>
              <dt>IBS calculé à {Math.round(tax.rate * 100)} %</dt>
              <dd className="text-end">{formatDZD(tax.computed)}</dd>
              <dt className="font-bold">IBS dû (minimum 10 000 DA)</dt>
              <dd className="text-end font-bold">{tax.exempt ? "Exonéré" : formatDZD(tax.due)}</dd>
              {instalments > 0 && (
                <>
                  <dt>Acomptes {year} déjà versés</dt>
                  <dd className="text-end">{formatDZD(instalments)}</dd>
                  <dt className="font-bold">Solde à payer</dt>
                  <dd className="text-end font-bold">{formatDZD(Math.max(0, tax.due - instalments))}</dd>
                </>
              )}
              {!tax.exempt && tax.due > 0 && (
                <>
                  <dt>Acomptes de {year + 1} (20 mars, 20 juin, 20 novembre)</dt>
                  <dd className="text-end">3 × {formatDZD(tax.instalment)}</dd>
                </>
              )}
            </dl>
            <form action={saveAdjustments} className="no-print mt-4 grid gap-3 border-t border-black/10 pt-3 sm:grid-cols-3">
              <input type="hidden" name="year" value={year} />
              {(
                [
                  ["add", "À réintégrer (DA)", adjust?.addCents],
                  ["remove", "À déduire (DA)", adjust?.removeCents],
                  ["deficit", "Déficits antérieurs (DA)", adjust?.deficitCents],
                ] as const
              ).map(([name, label, cents]) => (
                <label key={name} className="adm-field">
                  {label}
                  <input name={name} inputMode="decimal" defaultValue={cents ? dinarsInput(cents) : ""} className="adm-input" />
                </label>
              ))}
              <Submit className="adm-btn">Recalculer</Submit>
            </form>
            <form action={recordFiling} className="no-print mt-3 flex flex-wrap items-end gap-3 border-t border-black/10 pt-3">
              <input type="hidden" name="kind" value="g4" />
              <input type="hidden" name="period" value={year} />
              <label className="adm-field">
                G4 déposée le
                <input type="date" name="filedOn" defaultValue={filing?.filedOn ?? ""} className="adm-input" />
              </label>
              <label className="adm-field">
                IBS payé (DA)
                <input name="paid" inputMode="decimal" defaultValue={filing?.paidCents ? dinarsInput(filing.paidCents) : tax.exempt ? "" : dinarsInput(Math.max(0, tax.due - instalments))} className="adm-input" />
              </label>
              <label className="adm-field">
                Payé le
                <input type="date" name="paidOn" defaultValue={filing?.paidOn ?? ""} className="adm-input" />
              </label>
              <Submit className="adm-btn">Enregistrer</Submit>
            </form>
          </Card>
        )}

        <Card title="Bilan — Actif">
          <Statement rows={ASSETS} head={["Poste", "Brut", "Amort.", `Net ${year}`, `Net ${year - 1}`]} figures={(k) => [sum(ASSETS, k, gross(now)), sum(ASSETS, k, amort(now)), sum(ASSETS, k, net(now)), sum(ASSETS, k, net(before))]} />
        </Card>

        <Card title="Bilan — Passif">
          <Statement rows={LIABILITIES} head={["Poste", year, year - 1]} figures={(k) => [sum(LIABILITIES, k, passif(now)), sum(LIABILITIES, k, passif(before))]} />
          {!balanced && !filed && <p className="mt-2 text-sm font-bold text-rose-700">Le bilan n’est pas équilibré : vérifiez les écritures saisies à la main.</p>}
        </Card>

        <Card title="Paramètres fiscaux" className="no-print xl:col-span-2">
          <TaxSettingsForm tax={facts.tax} owner={owner} year={year} />
          <p className="adm-muted mt-3 text-xs">
            {exemptYear(facts.tax, year) ? "Cet exercice est couvert par l’exonération." : "Cet exercice est imposable."} Ces états préparent la liasse ; faites-les vérifier par votre comptable avant le dépôt.
          </p>
        </Card>
      </div>
    </>
  );
}
