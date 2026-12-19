import { desc, eq } from "drizzle-orm";
import { FileText, Mail, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Stat } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { MARKET_STAGES, documents, markets, purchases, suppliers } from "@/lib/db/schema";
import { formatDate, isUuid, today } from "@/lib/forms";
import { CRITERIA, STAGE, derived, priceTotals, score } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { deleteMarket, quoteFromMarket, saveBasics, saveChecklist, saveExecution, savePrices, saveResults, saveScore, setStage } from "../actions";
import { BasicsFields } from "../basics";

export const metadata: Metadata = { title: "Marché" };

const num = (cents: number) => (cents ? String(cents / 100) : "");

export default async function Market({ params, searchParams }: PageProps<"/admin/marches/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const [m] = isUuid(id) ? await db.select().from(markets).where(eq(markets.id, id)) : [];
  if (!m) notFound();
  const [bought, invoices] = await Promise.all([
    db.select({ p: purchases, supplier: suppliers.name }).from(purchases).leftJoin(suppliers, eq(suppliers.id, purchases.supplierId)).where(eq(purchases.marketId, m.id)).orderBy(desc(purchases.date)),
    db.select({ id: documents.id, number: documents.number, data: documents.data }).from(documents).where(eq(documents.kind, "invoice")).orderBy(desc(documents.createdAt)).limit(100),
  ]);
  const day = today();
  const dates = derived(m);
  const totals = priceTotals(m.prices);
  const points = score(m.suitability);
  const spent = bought.reduce((s, b) => s + b.p.htCents, 0);
  const revenue = m.contractCents ? Math.round(m.contractCents / 1.19) : totals.ht;
  const groups = [...new Set(m.checklist.map((c) => c.group))];
  const ranked = [...m.bidders].sort((a, b) => a.amountCents - b.amountCents);
  const hidden = <input type="hidden" name="id" value={m.id} />;

  return (
    <>
      <PageHeader title={m.title} subtitle={[m.authority, m.lot, m.reference && `avis ${m.reference}`].filter(Boolean).join(" · ")}>
        <a href={`/admin/marches/${m.id}/enveloppes`} target="_blank" className="adm-btn">
          <Mail className="size-4" />
          Enveloppes
        </a>
        <a href={`/admin/marches/${m.id}/bordereau`} target="_blank" className="adm-btn">
          <FileText className="size-4" />
          BPU et DQE
        </a>
      </PageHeader>
      <Flash searchParams={searchParams} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Étape" value={<span className="text-base">{STAGE[m.stage]}</span>} hint={points === null ? "à noter" : `opportunité ${points} %`} />
        <Stat label={m.contractCents ? "Montant du marché" : "Notre offre TTC"} value={formatDZD(m.contractCents || m.offerCents)} hint={m.estimatedCents ? `estimé ${formatDZD(m.estimatedCents)}` : undefined} />
        <Stat label="Marge prévue" value={totals.marginPct === null ? "—" : `${totals.marginPct} %`} hint={formatDZD(totals.margin)} />
        <Stat label="Achats engagés HT" value={formatDZD(spent)} hint={revenue ? `reste ${formatDZD(revenue - spent)}` : undefined} />
      </div>

      <Card title="Cycle de vie" className="mb-5">
        <ol className="mb-3 flex flex-wrap gap-1 text-xs">
          {MARKET_STAGES.filter((s) => s !== "lost" && s !== "abandoned").map((s, i) => {
            const reached = MARKET_STAGES.indexOf(m.stage) >= MARKET_STAGES.indexOf(s) && m.stage !== "lost" && m.stage !== "abandoned";
            return (
              <li key={s} className={`rounded-full px-2.5 py-1 ${m.stage === s ? "bg-accent font-bold text-night" : reached ? "bg-emerald-100 text-emerald-900" : "bg-black/5"}`}>
                {i + 1}. {STAGE[s]}
              </li>
            );
          })}
        </ol>
        <form action={setStage} className="flex flex-wrap items-end gap-3">
          {hidden}
          <label className="adm-field">
            Étape actuelle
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
          <Submit className="adm-btn adm-btn-primary">Mettre à jour</Submit>
        </form>
        <dl className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
          {[
            ["Dépôt des offres", m.submitBy && `${formatDate(m.submitBy)}${m.submitTime ? ` à ${m.submitTime}` : ""}`],
            ["Ouverture des plis", m.openingOn && formatDate(m.openingOn)],
            ["Fin de validité de l’offre (90 j + préparation)", dates.validUntil && formatDate(dates.validUntil)],
            ["Fin du délai de recours", dates.appealEnds && formatDate(dates.appealEnds)],
            ["Échéance d’exécution", dates.dueDelivery && formatDate(dates.dueDelivery)],
            ["Fin de la garantie", dates.warrantyEnds && formatDate(dates.warrantyEnds)],
          ]
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k as string} className="flex justify-between gap-3 border-b border-black/5 py-1">
                <dt className="adm-muted">{k}</dt>
                <dd className="font-semibold">{v}</dd>
              </div>
            ))}
        </dl>
      </Card>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Participer ? (décision)">
          <form id="decision" action={saveScore} className="grid gap-2">
            {hidden}
            {CRITERIA.map(([key, label]) => (
              <label key={key} className="flex items-center justify-between gap-3 text-sm">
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
            <div className="flex items-center gap-3">
              <Submit className="adm-btn">Noter</Submit>
              {points !== null && <Badge tone={points >= 70 ? "green" : points >= 50 ? "orange" : "red"}>{points} % — {points >= 70 ? "Participer" : points >= 50 ? "À discuter" : "Ne pas participer"}</Badge>}
            </div>
          </form>
        </Card>

        <Card title="Informations et dates">
          <form action={saveBasics} className="grid gap-3 sm:grid-cols-2">
            {hidden}
            <BasicsFields market={m} />
            <div className="sm:col-span-2">
              <Submit className="adm-btn">Enregistrer</Submit>
            </div>
          </form>
        </Card>

        <Card title={`Dossier à préparer — ${m.checklist.filter((c) => c.done).length}/${m.checklist.length}`} className="xl:col-span-2">
          <form id="dossier" action={saveChecklist} className="grid gap-4">
            {hidden}
            <div className="grid gap-5 lg:grid-cols-2">
              {groups.map((group) => (
                <fieldset key={group}>
                  <legend className="mb-2 text-sm font-bold">{group}</legend>
                  <ul className="grid gap-1.5">
                    {m.checklist.map((item, i) =>
                      item.group === group ? (
                        <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                          <label className="flex min-w-0 flex-1 items-start gap-2">
                            <input type="checkbox" name={`done${i}`} defaultChecked={item.done} className="mt-1" />
                            <span className={item.done ? "text-emerald-800" : ""}>{item.label}</span>
                          </label>
                          <input name={`note${i}`} defaultValue={item.note} placeholder="note" className="adm-input !w-40 !py-1 text-xs" aria-label={`Note : ${item.label}`} />
                        </li>
                      ) : null,
                    )}
                  </ul>
                </fieldset>
              ))}
            </div>
            <div className="grid gap-2 sm:grid-cols-[1fr_2fr_auto]">
              <input name="extraGroup" placeholder="Groupe (ex. Offre technique)" className="adm-input" />
              <input name="extra" placeholder="Ajouter une pièce demandée par ce cahier des charges" className="adm-input" />
              <Submit className="adm-btn adm-btn-primary">Enregistrer la liste</Submit>
            </div>
          </form>
        </Card>

        <Card title="Aide au chiffrage (bordereau des prix)" className="xl:col-span-2">
          <form id="prix" action={savePrices} className="grid gap-3">
            {hidden}
            <label className="adm-field">
              Une ligne par poste : désignation ; unité ; quantité ; coût unitaire HT ; prix unitaire HT (facultatif)
              <textarea
                name="lines"
                rows={Math.max(6, m.prices.length + 2)}
                defaultValue={m.prices.map((l) => [l.label, l.unit, l.quantity, l.costCents / 100, l.priceCents / 100].join(" ; ")).join("\n")}
                placeholder="Ordinateur portable i5 16 Go ; U ; 10 ; 95000"
                className="adm-input font-mono text-sm"
              />
            </label>
            <div className="flex flex-wrap items-end gap-3">
              <label className="adm-field">
                Marge sur coût (%)
                <input name="margin" inputMode="decimal" defaultValue="25" className="adm-input !w-24" />
              </label>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input type="checkbox" name="reprice" /> Recalculer tous les prix avec cette marge
              </label>
              <Submit className="adm-btn adm-btn-primary">Calculer</Submit>
            </div>
          </form>
          {m.prices.length > 0 && (
            <>
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-t border-black/10 pt-3 text-sm sm:grid-cols-5">
                {[["Total HT", totals.ht], ["TVA 19 %", totals.vat], ["Total TTC", totals.ttc], ["Coût HT", totals.cost], ["Marge", totals.margin]].map(([k, v]) => (
                  <div key={k as string}>
                    <dt className="adm-muted text-xs">{k}</dt>
                    <dd className="font-bold">{formatDZD(v as number)}</dd>
                  </div>
                ))}
              </dl>
              <form action={quoteFromMarket} className="mt-3">
                {hidden}
                <Submit className="adm-btn">Créer le devis à partir du bordereau</Submit>
              </form>
            </>
          )}
        </Card>

        <Card title="Ouverture des plis et résultats">
          <form id="resultats" action={saveResults} className="grid gap-3 sm:grid-cols-2">
            {hidden}
            <label className="adm-field">
              Ouverture des plis
              <input type="date" name="openingOn" defaultValue={m.openingOn ?? ""} className="adm-input" />
            </label>
            <label className="adm-field">
              Notre offre TTC (DA)
              <input name="offer" inputMode="decimal" defaultValue={num(m.offerCents)} className="adm-input" />
            </label>
            <label className="adm-field sm:col-span-2">
              Soumissionnaires : nom ; montant TTC ; note technique
              <textarea name="bidders" rows={5} defaultValue={m.bidders.map((b) => [b.name, b.amountCents / 100, b.technical ?? ""].join(" ; ")).join("\n")} className="adm-input font-mono text-sm" />
            </label>
            <label className="adm-field">
              Attribution provisoire publiée le
              <input type="date" name="provisionalOn" defaultValue={m.provisionalOn ?? ""} className="adm-input" />
            </label>
            <label className="adm-field">
              Délai de recours (jours)
              <input type="number" name="appealDays" defaultValue={m.appealDays} min={1} max={90} className="adm-input" />
            </label>
            <label className="adm-field">
              Attribution définitive le
              <input type="date" name="finalOn" defaultValue={m.finalOn ?? ""} className="adm-input" />
            </label>
            <div className="self-end">
              <Submit className="adm-btn">Enregistrer</Submit>
            </div>
          </form>
          {ranked.length > 0 && (
            <ol className="mt-4 divide-y divide-black/5 border-t border-black/10 text-sm">
              {ranked.map((b, i) => (
                <li key={i} className="flex justify-between gap-3 py-2">
                  <span>
                    {i + 1}. {b.name}
                    {b.technical !== null && <span className="adm-muted"> · note technique {b.technical}</span>}
                  </span>
                  <span className="font-semibold">
                    {formatDZD(b.amountCents)}
                    {m.offerCents > 0 && <span className="adm-muted ms-2 text-xs">{`${b.amountCents >= m.offerCents ? "+" : ""}${Math.round(((b.amountCents - m.offerCents) * 100) / m.offerCents)} %`}</span>}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </Card>

        <Card title="Marché, exécution et réceptions">
          <form id="execution" action={saveExecution} className="grid gap-3 sm:grid-cols-2">
            {hidden}
            {(
              [
                ["contractNumber", "N° du marché ou contrat", "text", m.contractNumber],
                ["contractOn", "Signé le", "date", m.contractOn ?? ""],
                ["contract", "Montant TTC (DA)", "text", num(m.contractCents)],
                ["performance", "Caution de bonne exécution (DA)", "text", num(m.performanceCents)],
                ["retentionPct", "Retenue de garantie (%)", "number", String(m.retentionPct)],
                ["serviceOrderOn", "Ordre de service le", "date", m.serviceOrderOn ?? ""],
                ["executionDays", "Délai d’exécution (jours)", "number", String(m.executionDays ?? "")],
                ["progress", "Avancement (%)", "number", String(m.progress)],
                ["provisionalReceptionOn", "Réception provisoire", "date", m.provisionalReceptionOn ?? ""],
                ["warrantyMonths", "Garantie (mois)", "number", String(m.warrantyMonths)],
                ["finalReceptionOn", "Réception définitive", "date", m.finalReceptionOn ?? ""],
              ] as const
            ).map(([name, label, type, value]) => (
              <label key={name} className="adm-field">
                {label}
                <input name={name} type={type} defaultValue={value} className="adm-input" />
              </label>
            ))}
            <label className="adm-field">
              Facture du marché
              <select name="invoiceId" defaultValue={m.invoiceId ?? ""} className="adm-input">
                <option value="">—</option>
                {invoices.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.number} · {i.data.buyer.name.slice(0, 50)}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field sm:col-span-2">
              Suivi des travaux, réserves, correspondances
              <textarea name="notes" rows={4} defaultValue={m.notes} className="adm-input" />
            </label>
            <div className="sm:col-span-2">
              <Submit className="adm-btn">Enregistrer</Submit>
            </div>
          </form>
          {m.invoiceId && (
            <p className="mt-3 text-sm">
              <a href={`/admin/documents/${m.invoiceId}/pdf`} target="_blank" className="font-semibold text-accent underline">
                Facture du marché (PDF)
              </a>{" "}
              — imprimez-la en quatre exemplaires, cachetés et signés.
            </p>
          )}
        </Card>

        <Card title="Achats pour ce marché" className="xl:col-span-2" action={<Link href="/admin/achats/nouveau" className="text-sm font-semibold text-accent">Ajouter un achat</Link>}>
          {bought.length === 0 ? (
            <Empty>Aucun achat rattaché. Choisissez ce marché dans la fiche d’un achat.</Empty>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {bought.map(({ p, supplier }) => (
                <li key={p.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/achats/${p.id}`} className="hover:text-accent">
                    {formatDate(p.date)} · {p.label} {supplier && `· ${supplier}`}
                  </Link>
                  <strong>{formatDZD(p.htCents)} HT</strong>
                </li>
              ))}
            </ul>
          )}
          {user.role === "owner" && (
            <form action={deleteMarket} className="mt-4">
              {hidden}
              <Submit className="adm-btn adm-btn-danger" confirm="Supprimer ce suivi de marché ?">
                <Trash2 className="size-4" />
                Supprimer le suivi
              </Submit>
            </form>
          )}
          <p className="adm-muted mt-2 text-xs">Jour : {formatDate(day)}</p>
        </Card>
      </div>
    </>
  );
}
