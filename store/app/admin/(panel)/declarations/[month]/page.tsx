import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { declarations, penaltyEstimate, stateOf } from "@/lib/accounting/g50";
import { loadFacts } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { formatDate, today } from "@/lib/forms";
import { formatDZD, dinarsInput } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { monthName } from "@/lib/stats/compute";
import { PrintButton } from "@/components/admin/print-button";
import { recordFiling, setBookedOn, setTaxNature } from "../actions";
import { STATE } from "../page";

export const metadata: Metadata = { title: "G50" };

const Row = ({ code, label, base, tax, strong }: { code: string; label: string; base?: number; tax: number; strong?: boolean }) => (
  <tr className={strong ? "font-bold" : ""}>
    <td className="whitespace-nowrap font-mono text-xs">{code}</td>
    <td>{label}</td>
    <td className="whitespace-nowrap text-end">{base === undefined ? "" : formatDZD(base)}</td>
    <td className="whitespace-nowrap text-end">{formatDZD(tax)}</td>
  </tr>
);

export default async function G50({ params, searchParams }: PageProps<"/admin/declarations/[month]">) {
  await requireUser();
  const { month } = await params;
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) notFound();
  const [facts, store] = await Promise.all([loadFacts(), getSettings()]);
  const d = declarations(facts.sales, facts.purchases, facts.movements, { startMonth: facts.tax.startMonth, openingCreditCents: facts.tax.openingVatCreditCents, until: facts.today }).find((x) => x.month === month);
  if (!d) notFound();
  const filing = facts.filings.find((f) => f.kind === "g50" && f.period === month);
  const state = stateOf(d, filing, facts.today);
  const penalty = state === "late" ? penaltyEstimate(d.dueCents, d.deadline, facts.today) : 0;
  const total = d.dueCents + d.stampCents;
  const sales = new Map(facts.sales.map((s) => [s.id, s]));
  // Invoices or payments corrected after filing: what was declared no longer matches.
  const changed = filing?.filedOn && (filing.collectedCents !== d.collectedCents || filing.deductibleCents !== d.creditInCents + d.goodsDeductibleCents + d.assetDeductibleCents);

  return (
    <>
      <PageHeader title={`G50 · ${monthName(month, true)}`} subtitle={`À déposer au plus tard le ${formatDate(d.deadline)}`}>
        <Badge tone={STATE[state].tone}>{STATE[state].label}</Badge>
        <PrintButton />
        <Link href={`/admin/declarations?annee=${month.slice(0, 4)}`} className="adm-btn">
          Tous les mois
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      {changed && (
        <p role="alert" className="mb-4 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Déclaré : TVA collectée {formatDZD(filing.collectedCents)}, déductions {formatDZD(filing.deductibleCents)}. Les données donnent aujourd’hui {formatDZD(d.collectedCents)} et {formatDZD(d.creditInCents + d.goodsDeductibleCents + d.assetDeductibleCents)} : voyez avec votre comptable pour une déclaration rectificative ou complémentaire.
        </p>
      )}
      {penalty > 0 && <p className="mb-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-900">En retard : pénalités estimées à {formatDZD(penalty)} en plus des droits.</p>}

      <section className="adm-card mb-5 p-4 sm:p-5">
        <p className="adm-muted text-xs font-semibold uppercase">Série G n° 50 · Déclaration tenant lieu de bordereau-avis de versement</p>
        <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {[
            ["Raison sociale", store.legalName],
            ["Forme juridique", store.legalForm],
            ["NIF", store.nif],
            ["Article d’imposition", store.ai],
            ["Activité", store.activity],
            ["Adresse", store.addressFr],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="adm-muted">{k} :</dt>
              <dd className="font-semibold">{v || "—"}</dd>
            </div>
          ))}
        </dl>

        <h2 className="adm-h2 mt-5 mb-2">I — Taxe sur la valeur ajoutée</h2>
        <div className="overflow-x-auto">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Opérations et déductions</th>
                <th className="!text-end">Chiffre d’affaires</th>
                <th className="!text-end">Montant TVA</th>
              </tr>
            </thead>
            <tbody>
              {d.rows.map((r) => (
                <Row key={r.code} code={r.code} label={r.label} base={r.baseCents} tax={r.taxCents} />
              ))}
              {d.exemptCents > 0 && <Row code="E3B32" label="Opérations non imposables (autres)" base={d.exemptCents} tax={0} />}
              <Row code="E3B96" label="Total des droits dus (A)" tax={d.collectedCents} strong />
              <Row code="E3B90" label="Précompte antérieur (crédit reporté)" tax={d.creditInCents} />
              <Row code="E3B91" label="TVA sur achats de biens, matières et services" tax={d.goodsDeductibleCents} />
              <Row code="E3B92" label="TVA sur achats de biens amortissables" tax={d.assetDeductibleCents} />
              <Row code="E3B110" label="Total des déductions (B)" tax={d.creditInCents + d.goodsDeductibleCents + d.assetDeductibleCents} strong />
              <Row code="E3B120" label="TVA à payer au titre du mois" tax={d.dueCents} strong />
              <Row code="E3B130" label="Précompte à reporter sur le mois suivant" tax={d.creditOutCents} />
              <Row code="E2E12" label="Droit de timbre (encaissements en espèces)" tax={d.stampCents} />
              <Row code="" label="Total à payer (hors autres rubriques : IRG salaires, acomptes IBS…)" tax={total} strong />
            </tbody>
          </table>
        </div>
        <p className="adm-muted mt-2 text-xs">La ligne « autres » des services à 19 % est à confirmer avec votre comptable. Les rubriques IRG salaires et acomptes IBS se reportent à part.</p>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Ce qui compose ce mois">
          {d.lines.length === 0 ? (
            <Empty>Aucune opération imposable exigible ce mois.</Empty>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {d.lines.map((l, i) => {
                const s = sales.get(l.saleId);
                return (
                  <li key={i} className="py-2">
                    <div className="flex justify-between gap-3">
                      <span>
                        <strong>{l.number}</strong> · {l.client}
                      </span>
                      <span className="font-semibold">{formatDZD(l.taxCents)}</span>
                    </div>
                    <p className="adm-muted text-xs">
                      Facture du {formatDate(l.date)} · HT {formatDZD(l.baseCents)} · exigible par {l.why}
                    </p>
                    {s && (
                      <form action={setTaxNature} className="no-print mt-1 flex items-center gap-2 text-xs">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="month" value={month} />
                        <span className="adm-muted">Nature :</span>
                        <select name="nature" defaultValue={s.nature} className="adm-input !w-auto !py-1 text-xs">
                          <option value="services">Services (TVA à l’encaissement)</option>
                          <option value="goods">Marchandises</option>
                        </select>
                        <Submit className="adm-btn !py-1 text-xs">OK</Submit>
                      </form>
                    )}
                    {s && !s.creditOf && (
                      <form action={setBookedOn} className="no-print mt-1 flex items-center gap-2 text-xs">
                        <input type="hidden" name="id" value={s.id} />
                        <input type="hidden" name="month" value={month} />
                        <span className="adm-muted">Comptabilisée le :</span>
                        <input type="date" name="date" defaultValue={s.bookedOn ?? s.date} className="adm-input !w-auto !py-1 text-xs" />
                        <Submit className="adm-btn !py-1 text-xs">OK</Submit>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Dépôt et paiement" className="no-print">
          <form action={recordFiling} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="kind" value="g50" />
            <input type="hidden" name="period" value={month} />
            <input type="hidden" name="collected" value={String((filing?.collectedCents ?? d.collectedCents) / 100)} />
            <input type="hidden" name="deductible" value={String((filing?.deductibleCents ?? d.goodsDeductibleCents + d.assetDeductibleCents + d.creditInCents) / 100)} />
            <input type="hidden" name="stamp" value={String((filing?.stampCents ?? d.stampCents) / 100)} />
            <label className="adm-field">
              Déposée le
              <input type="date" name="filedOn" defaultValue={filing?.filedOn ?? today()} className="adm-input" />
            </label>
            <label className="adm-field">
              Payée le
              <input type="date" name="paidOn" defaultValue={filing?.paidOn ?? ""} className="adm-input" />
            </label>
            <label className="adm-field">
              Montant payé (DA), pénalités comprises
              <input name="paid" inputMode="decimal" defaultValue={dinarsInput(filing?.paidCents ?? total)} className="adm-input" />
            </label>
            <label className="adm-field">
              Dont acompte IBS (DA)
              <input name="ibs" inputMode="decimal" defaultValue={dinarsInput(filing?.ibsCents ?? 0)} className="adm-input" />
            </label>
            <label className="adm-field">
              Dont IRG sur salaires (DA)
              <input name="other" inputMode="decimal" defaultValue={dinarsInput(filing?.otherCents ?? 0)} className="adm-input" />
            </label>
            <label className="adm-field sm:col-span-2">
              Note (n° de quittance…)
              <input name="note" className="adm-input" />
            </label>
            <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
