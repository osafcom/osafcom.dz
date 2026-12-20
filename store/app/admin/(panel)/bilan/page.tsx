import { AlertTriangle, Download } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { PrintButton } from "@/components/admin/print-button";
import { Card, Flash, PageHeader, Stat } from "@/components/admin/ui";
import { exemptYear } from "@/lib/accounting/facts";
import { loadJournal } from "@/lib/accounting/load";
import { balanceSheet, ibs, tcr } from "@/lib/accounting/statements";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/forms";
import { formatDZD, dinarsInput } from "@/lib/money";
import { recordFiling, saveTaxSettings } from "../declarations/actions";
import { saveAdjustments } from "../ecritures/actions";

export const metadata: Metadata = { title: "Bilan, TCR et IBS" };

const money = (cents: number) => (cents ? formatDZD(cents) : "—");

export default async function Statements({ searchParams }: PageProps<"/admin/bilan">) {
  const user = await requireUser();
  const owner = user.role === "owner";
  const { facts, years, entries } = await loadJournal();
  const current = Number(facts.today.slice(0, 4));
  const year = Number((await searchParams).annee) || current - 1;
  const result = tcr(entries, year);
  const previous = tcr(entries, year - 1);
  const sheet = balanceSheet(entries, year, facts.today);
  const before = balanceSheet(entries, year - 1, facts.today);
  const tax = ibs(entries, year, facts.tax, facts.purchases, facts.movements);
  const opening = facts.manual.some((m) => m.opening);
  const filing = facts.filings.find((f) => f.kind === "g4" && f.period === String(year));
  const adjust = facts.tax.adjustments[String(year)];
  const instalments = facts.filings.filter((f) => f.kind === "g50" && f.period.startsWith(`${year}-`) && f.paidOn).reduce((s, f) => s + (f.ibsCents ?? 0), 0);

  return (
    <>
      <PageHeader title={`Exercice ${year}`} subtitle={`Au ${formatDate(sheet.end)} · présentation SCF`}>
        {[...new Set([...years, current - 1])].sort().map((y) => (
          <Link key={y} href={`/admin/bilan?annee=${y}`} className={`adm-btn ${y === year ? "adm-btn-dark" : ""}`}>
            {y}
          </Link>
        ))}
        <PrintButton />
        <a href={`/admin/ecritures/export?annee=${year}`} className="adm-btn">
          <Download className="size-4" />
          Journal CSV
        </a>
      </PageHeader>
      <Flash searchParams={searchParams} />

      {!opening && (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" />
          <span>
            Le bilan d’ouverture n’est pas saisi : capital, soldes de banque, immobilisations et dettes antérieurs manquent. Saisissez-le depuis votre dernier bilan dans{" "}
            <Link href="/admin/ecritures" className="font-semibold underline">
              Écritures
            </Link>
            .
          </span>
        </p>
      )}

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Chiffre d’affaires (facturé)" value={formatDZD(result.revenue)} hint={`${year - 1} : ${formatDZD(previous.revenue)}`} />
        <Stat label="Résultat avant impôt" value={formatDZD(result.beforeTax)} />
        <Stat label="IBS" value={tax.exempt ? "Exonéré" : formatDZD(tax.due)} hint={tax.exempt ? "label start-up" : `taux ${Math.round(tax.rate * 100)} %`} />
        <Stat label="Résultat net" value={formatDZD(result.result)} />
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Compte de résultats (TCR, par nature)">
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Rubrique</th>
                  <th className="!text-end">{year}</th>
                  <th className="!text-end">{year - 1}</th>
                </tr>
              </thead>
              <tbody>
                {result.lines.map((l, i) => (
                  <tr key={l.code} className={l.total ? "bg-black/[0.03] font-bold" : ""}>
                    <td>
                      <span className="adm-muted me-2 font-mono text-xs">{l.code}</span>
                      {l.label}
                    </td>
                    <td className="whitespace-nowrap text-end">{money(l.cents)}</td>
                    <td className="adm-muted whitespace-nowrap text-end">{money(previous.lines[i].cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title={tax.exempt ? "IBS (G4) — exonération start-up" : "IBS à déclarer (G4, avant le 30 avril)"}>
          <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-sm">
            <dt>Résultat comptable avant impôt</dt>
            <dd className="text-end">{formatDZD(tax.accounting)}</dd>
            <dt>Réintégrations (espèces &gt; 1 000 000 DA, pénalités, autres)</dt>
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
          {!facts.tax.exemption && facts.tax.labelDate === "" && (
            <p className="mt-3 rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900">
              Votre société a un label start-up : la loi de finances 2026 (art. 100) exonère ces sociétés de l’IBS pendant 4 ans, avec l’attestation d’exonération délivrée par les impôts. Renseignez-la ci-dessous si vous l’avez.
            </p>
          )}
          <form action={saveAdjustments} className="no-print mt-4 grid gap-3 border-t border-black/10 pt-3 sm:grid-cols-3">
            <input type="hidden" name="year" value={year} />
            <label className="adm-field">
              À réintégrer (DA)
              <input name="add" inputMode="decimal" defaultValue={adjust?.addCents ? dinarsInput(adjust.addCents) : ""} className="adm-input" />
            </label>
            <label className="adm-field">
              À déduire (DA)
              <input name="remove" inputMode="decimal" defaultValue={adjust?.removeCents ? dinarsInput(adjust.removeCents) : ""} className="adm-input" />
            </label>
            <label className="adm-field">
              Déficits antérieurs (DA)
              <input name="deficit" inputMode="decimal" defaultValue={adjust?.deficitCents ? dinarsInput(adjust.deficitCents) : ""} className="adm-input" />
            </label>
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

        <Card title="Bilan — Actif">
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Poste</th>
                  <th className="!text-end">Brut</th>
                  <th className="!text-end">Amort.</th>
                  <th className="!text-end">Net {year}</th>
                  <th className="!text-end">Net {year - 1}</th>
                </tr>
              </thead>
              <tbody>
                {sheet.actif.map((a, i) => (
                  <tr key={a.label} className={a.total ? "bg-black/[0.03] font-bold" : ""}>
                    <td>{a.label}</td>
                    <td className="whitespace-nowrap text-end">{money(a.gross)}</td>
                    <td className="whitespace-nowrap text-end">{money(a.amort)}</td>
                    <td className="whitespace-nowrap text-end">{money(a.net)}</td>
                    <td className="adm-muted whitespace-nowrap text-end">{money(before.actif[i].net)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Bilan — Passif">
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Poste</th>
                  <th className="!text-end">{year}</th>
                  <th className="!text-end">{year - 1}</th>
                </tr>
              </thead>
              <tbody>
                {sheet.passif.map((p, i) => (
                  <tr key={p.label} className={p.total ? "bg-black/[0.03] font-bold" : ""}>
                    <td>{p.label}</td>
                    <td className="whitespace-nowrap text-end">{money(p.cents)}</td>
                    <td className="adm-muted whitespace-nowrap text-end">{money(before.passif[i].cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!sheet.balanced && <p className="mt-2 text-sm font-bold text-rose-700">Le bilan n’est pas équilibré : vérifiez les écritures saisies à la main.</p>}
        </Card>

        <Card title="Paramètres fiscaux" className="no-print xl:col-span-2">
          <form action={saveTaxSettings}>
            <fieldset disabled={!owner} className="grid gap-3 sm:grid-cols-3">
              <input type="hidden" name="year" value={year} />
              <label className="adm-field">
                Taux d’IBS (art. 150 CIDTA)
                <select name="ibsRate" defaultValue={String(facts.tax.ibsRate)} className="adm-input">
                  <option value="0.26">26 % — services et commerce</option>
                  <option value="0.19">19 % — production de biens</option>
                  <option value="0.23">23 % — bâtiment et tourisme</option>
                </select>
              </label>
              <label className="adm-field">
                Label start-up obtenu le
                <input type="date" name="labelDate" defaultValue={facts.tax.labelDate} className="adm-input" />
              </label>
              <div className="grid content-end gap-1 text-sm">
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="exemption" defaultChecked={facts.tax.exemption} /> J’ai l’attestation d’exonération
                </label>
                <label className="flex items-center gap-2">
                  <input type="checkbox" name="renewed" defaultChecked={facts.tax.renewed} /> Label renouvelé (+2 ans)
                </label>
              </div>
              <label className="adm-field">
                Premier mois déclaré ici
                <input type="month" name="startMonth" defaultValue={facts.tax.startMonth} className="adm-input" />
              </label>
              <label className="adm-field">
                Crédit de TVA à cette date (DA)
                <input name="openingCredit" inputMode="decimal" defaultValue={facts.tax.openingVatCreditCents ? dinarsInput(facts.tax.openingVatCreditCents) : ""} className="adm-input" />
              </label>
              <div className="self-end">
                <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
              </div>
            </fieldset>
          </form>
          <p className="adm-muted mt-3 text-xs">
            {exemptYear(facts.tax, year) ? "Cet exercice est couvert par l’exonération." : "Cet exercice est imposable."} Ces états préparent la liasse ; faites-les vérifier par votre comptable avant le dépôt.
          </p>
        </Card>
      </div>
    </>
  );
}
