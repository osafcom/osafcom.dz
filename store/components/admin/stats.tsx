import { eq } from "drizzle-orm";
import Link from "next/link";
import { db } from "@/lib/db";
import { leadActivities } from "@/lib/db/schema";
import type { Document } from "@/lib/documents/store";
import { formatDate, today } from "@/lib/forms";
import {
  CHANNEL, CLAIM_STATUS, CONDITION, CONTENT_STATUS, DELIVERY_MODE, DOC_STATUS, HEALTH, LEAD_STATUS, LEAD_TYPE,
  ORDER_STATUS, PAYMENT_METHOD, PROJECT_KIND, PROJECT_STAGE, TASK_AREA, TASK_STATUS, TX_CATEGORY, TX_METHOD,
} from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { paymentsEnabled } from "@/lib/payments/service";
import * as stats from "@/lib/stats/compute";
import * as load from "@/lib/stats/load";
import { wilayas } from "@/lib/wilayas";
import { BLUE, Bars, Columns, ORANGE, StatBlock, type Figure } from "./charts";

// The statistics of each part of the Hub. A list page shows them over the last 12 months; the
// statistics page shows them over the period chosen there, with every chart open (`full`).

type Scope = { period?: stats.Period; full?: boolean };

const label = (map: Record<string, string | { label: string }>) => (key: string) => {
  const entry = map[key];
  return typeof entry === "string" ? entry : (entry?.label ?? key);
};
const percent = (value: number | null) => (value === null ? "—" : `${value} %`);
const days = (value: number) => `${value} j`;
const since = (period: stats.Period) => (stats.PERIODS.find(([key]) => key === period)![1] === "Depuis le début" ? "depuis le début" : period === "mois" ? "ce mois" : period === "annee" ? "cette année" : period === "trimestre" ? "sur 3 mois" : "sur 12 mois");
const scope = ({ period = "12m", full = false }: Scope) => ({ period, full, day: today(), start: stats.periodStart(period, today()), when: since(period) });
const columns = (months: string[], series: { name: string; color?: string; values: number[] }[], format?: (v: number) => string) => (
  <Columns labels={months.map((m) => stats.monthName(m))} titles={months.map((m) => stats.monthName(m, true))} series={series} format={format} />
);
const wilaya = (code: string) => (code === "0" ? "Non renseignée" : (wilayas.find((w) => String(w.code) === code)?.fr ?? code));
const CLIENT_TYPE: Record<string, string> = { individual: "Particuliers", company: "Entreprises", public: "Organismes publics" };
const SOURCE: Record<string, string> = { web: "Boutique en ligne", admin: "Saisie par l’équipe", quote: "Devis accepté", website: "Site web", store: "Boutique", manual: "Ajouté à la main" };

// ------------------------------------------------------------------ money

export async function MoneyStats({ focus = "all", ...props }: Scope & { focus?: "all" | "invoices" | "cash" }) {
  const { day, start, when, full } = scope(props);
  const m = stats.moneyStats(await load.loadDocuments(), await load.loadTransactions(), day, start);
  const invoices = [
    { label: `Facturé ${when}`, value: formatDZD(m.billed), hint: `${m.invoices} facture(s)` },
    { label: "Reste à encaisser", value: formatDZD(m.due), hint: `${m.unpaid} facture(s) impayée(s)` },
    { label: "Facture moyenne", value: formatDZD(m.averageInvoice) },
    { label: "Plus ancienne impayée", value: m.unpaid ? days(m.oldest) : "—" },
  ];
  const cash = [
    { label: `Encaissé ${when}`, value: formatDZD(m.collected) },
    { label: `Dépensé ${when}`, value: formatDZD(m.spent) },
    { label: `Résultat ${when}`, value: formatDZD(m.collected - m.spent), hint: "encaissé moins dépensé" },
    { label: "Taux d’encaissement", value: percent(stats.share(m.billed - m.due, m.billed)), hint: "part payée du facturé" },
  ];
  const billedVsCollected: Figure = { title: "Facturé et encaissé par mois", wide: true, chart: columns(m.months, [{ name: "Facturé", color: BLUE, values: m.billedByMonth }, { name: "Encaissé", color: ORANGE, values: m.collectedByMonth }], formatDZD) };
  const inOut: Figure = { title: "Entrées et sorties par mois", wide: true, chart: columns(m.months, [{ name: "Entrées", color: BLUE, values: m.collectedByMonth }, { name: "Sorties", color: ORANGE, values: m.spentByMonth }], formatDZD) };
  const invoiceFigures: Figure[] = [
    billedVsCollected,
    { title: "Impayés par ancienneté", chart: <Bars items={m.aging} format={formatDZD} /> },
    { title: "Factures impayées", chart: <Bars items={m.open.slice(0, 8).map((r) => ({ label: `${r.number} · ${r.client}`, value: r.due }))} format={formatDZD} /> },
  ];
  const cashFigures: Figure[] = [
    inOut,
    { title: `Encaissements par mode, ${when}`, chart: <Bars items={m.byMethod} format={formatDZD} name={label(TX_METHOD)} /> },
    { title: `Encaissements par nature, ${when}`, chart: <Bars items={m.incomeBy} format={formatDZD} name={label(TX_CATEGORY)} /> },
    { title: `Dépenses par nature, ${when}`, chart: <Bars items={m.spentBy} format={formatDZD} name={label(TX_CATEGORY)} color={ORANGE} /> },
  ];
  if (focus === "invoices") return <StatBlock tiles={invoices} figures={invoiceFigures} full={full} />;
  if (focus === "cash") return <StatBlock tiles={cash} figures={cashFigures} full={full} />;
  return <StatBlock tiles={[...invoices, ...cash]} figures={[...invoiceFigures, ...cashFigures]} full={full} />;
}

// ------------------------------------------------------------------ quotes and orders

export async function QuoteStats(props: Scope) {
  const { day, start, when, full } = scope(props);
  const q = stats.quoteStats(await load.loadDocuments(), day, start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Devis émis ${when}`, value: q.issued, hint: formatDZD(q.value) },
        { label: "Taux d’acceptation", value: percent(q.acceptance), hint: `${q.accepted} accepté(s), ${q.declined} refusé(s), ${q.expired} expiré(s)` },
        { label: "En attente de réponse", value: q.pending, hint: formatDZD(q.pendingValue) },
        { label: "Accepté en valeur", value: formatDZD(q.acceptedValue) },
        { label: "Devis moyen", value: formatDZD(q.average) },
        { label: "Délai de réponse", value: q.accepted + q.declined ? days(q.daysToAnswer) : "—", hint: "entre l’émission et la réponse" },
        { label: `Demandes reçues ${when}`, value: q.requests, hint: `${q.requestsWaiting} à traiter` },
        { label: "Brouillons", value: q.drafts },
      ]}
      figures={[
        { title: "Devis émis et acceptés par mois", wide: true, chart: columns(q.months, [{ name: "Émis", color: BLUE, values: q.issuedByMonth }, { name: "Acceptés", color: ORANGE, values: q.acceptedByMonth }]) },
        { title: "Devis par issue", chart: <Bars items={[{ label: "Acceptés", value: q.accepted }, { label: "En attente", value: q.pending }, { label: "Refusés", value: q.declined }, { label: "Expirés", value: q.expired }]} /> },
      ]}
    />
  );
}

export async function OrderStats(props: Scope) {
  const { day, start, when, full } = scope(props);
  const o = stats.orderStats(await load.loadOrders(), day, start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Commandes ${when}`, value: o.count, hint: formatDZD(o.value) },
        { label: "Panier moyen", value: formatDZD(o.average) },
        { label: "À confirmer", value: o.toConfirm, href: "/admin/commandes?statut=new" },
        { label: "En cours", value: o.inProgress, hint: `${percent(o.lost)} annulées ou retournées` },
      ]}
      figures={[
        { title: "Commandes par mois", wide: true, chart: columns(o.months, [{ name: "Commandes", values: o.countByMonth }]) },
        { title: "Montant commandé par mois", wide: true, chart: columns(o.months, [{ name: "Montant", values: o.valueByMonth }], formatDZD) },
        { title: "Par statut", chart: <Bars items={o.byStatus} name={label(ORDER_STATUS)} /> },
        { title: "Par origine", chart: <Bars items={o.bySource} name={label(SOURCE)} /> },
        { title: "Par wilaya", chart: <Bars items={o.byWilaya.slice(0, 8)} name={wilaya} /> },
        { title: "Livraison choisie", chart: <Bars items={o.byDelivery} name={label(DELIVERY_MODE)} /> },
        { title: "Paiement prévu", chart: <Bars items={o.byPayment} name={label(PAYMENT_METHOD)} /> },
      ]}
    />
  );
}

export async function SalesStats(props: Scope) {
  const { start, when, full } = scope(props);
  const s = stats.salesStats(await load.loadOrderItems(), await load.loadOrders(), await load.loadProducts(), await load.loadCategories(), start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Unités vendues ${when}`, value: s.units },
        { label: "Montant commandé", value: formatDZD(s.amount) },
      ]}
      figures={[
        { title: "Meilleures ventes en montant", chart: <Bars items={s.byAmount} format={formatDZD} /> },
        { title: "Meilleures ventes en quantité", chart: <Bars items={s.byQuantity} /> },
        { title: "Ventes par catégorie", chart: <Bars items={s.byCategory} format={formatDZD} /> },
        { title: "Produits, services et lignes libres", chart: <Bars items={s.byKind} format={formatDZD} /> },
      ]}
    />
  );
}

// ------------------------------------------------------------------ clients

export async function ClientStats(props: Scope) {
  const { day, start, when, full } = scope(props);
  const c = stats.clientStats(await load.loadClients(), await load.loadDocuments(), await load.loadOrders(), await load.loadTransactions(), day, start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: "Clients", value: c.total },
        { label: `Nouveaux ${when}`, value: c.new },
        { label: "Ont commandé", value: c.buying },
        { label: "Clients fidèles", value: percent(c.repeatShare), hint: `${c.repeat} avec au moins 2 commandes` },
      ]}
      figures={[
        { title: `Meilleurs clients, facturé ${when}`, chart: <Bars items={c.topBilled} format={formatDZD} /> },
        { title: "Ce que les clients doivent", chart: <Bars items={c.topDue} format={formatDZD} color={ORANGE} /> },
        { title: "Nouveaux clients par mois", wide: true, chart: columns(c.months, [{ name: "Clients", values: c.newByMonth }]) },
        { title: "Par type", chart: <Bars items={c.byType} name={label(CLIENT_TYPE)} /> },
        { title: "Par wilaya", chart: <Bars items={c.byWilaya.slice(0, 8)} name={wilaya} /> },
      ]}
    />
  );
}

export async function OneClientStats({ clientId }: { clientId: string }) {
  const c = stats.oneClient(clientId, await load.loadDocuments(), await load.loadOrders(), await load.loadTransactions(), await load.loadWarranties(), today());
  return (
    <StatBlock
      tiles={[
        { label: "Facturé au total", value: formatDZD(c.billed) },
        { label: "Encaissé", value: formatDZD(c.paid) },
        { label: "Reste dû", value: formatDZD(c.due) },
        { label: "Commandes", value: c.orders, hint: `moyenne ${formatDZD(c.averageOrder)}` },
        { label: "Devis émis", value: c.quotes, hint: `acceptation ${percent(c.acceptance)}` },
        { label: "Garanties en cours", value: c.warranties },
        { label: "Client depuis", value: c.first ? formatDate(c.first) : "—" },
        { label: "Dernier achat", value: c.last ? formatDate(c.last) : "—" },
      ]}
      figures={[{ title: "Facturé par mois", wide: true, chart: columns(c.months, [{ name: "Facturé", values: c.billedByMonth }], formatDZD) }]}
    />
  );
}

// ------------------------------------------------------------------ catalogue

export async function CatalogStats({ view = "products", ...props }: Scope & { view?: "products" | "categories" }) {
  const { full } = scope(props);
  const c = stats.catalogStats(await load.loadProducts(), await load.loadCategories());
  const byCategory: Figure = { title: "Produits en ligne par catégorie", chart: <Bars items={c.byCategory} /> };
  if (view === "categories") {
    const { start, when } = scope(props);
    const sold = stats.salesStats(await load.loadOrderItems(), await load.loadOrders(), await load.loadProducts(), await load.loadCategories(), start);
    return (
      <StatBlock
        full={full}
        tiles={[{ label: "Catégories", value: c.categories }, { label: "Produits en ligne", value: c.active }, { label: `Ventes ${when}`, value: formatDZD(sold.amount) }, { label: "Unités vendues", value: sold.units }]}
        figures={[byCategory, { title: `Ventes par catégorie, ${when}`, chart: <Bars items={sold.byCategory} format={formatDZD} /> }]}
      />
    );
  }
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: "Produits en ligne", value: c.active, hint: `${c.products} au catalogue, ${c.featured} mis en avant` },
        { label: "Services proposés", value: c.services },
        { label: "En rupture", value: c.out, hint: `${c.low} avec 3 unités ou moins`, href: "/admin/produits?stock=out" },
        { label: "Valeur du stock", value: formatDZD(c.stockValue), hint: `${c.units} unité(s), prix de vente` },
        { label: "Sans prix", value: c.unpriced, hint: "en ligne, sur devis" },
        { label: "Sur commande", value: c.onOrder, hint: "stock non suivi" },
        { label: "Masqués", value: c.hidden },
        { label: "Catégories", value: c.categories, href: "/admin/categories" },
      ]}
      figures={[byCategory, { title: "Par marque", chart: <Bars items={c.byBrand} /> }, { title: "Par état", chart: <Bars items={c.byCondition} name={label(CONDITION)} /> }]}
    />
  );
}

export async function OneProductStats({ productId }: { productId: string }) {
  const p = stats.oneProduct(productId, await load.loadOrderItems(), await load.loadOrders(), await load.loadDocuments(), await load.loadWarranties(), today());
  return (
    <StatBlock
      tiles={[
        { label: "Unités vendues", value: p.units, hint: `${p.orders} commande(s)` },
        { label: "Montant commandé", value: formatDZD(p.amount) },
        { label: "Devis qui le citent", value: p.quotes, hint: `acceptation ${percent(p.acceptance)}` },
        { label: "Dernière vente", value: p.last ? formatDate(p.last) : "—", hint: `${p.warranties} garantie(s) en cours` },
      ]}
      figures={[{ title: "Unités vendues par mois", wide: true, chart: columns(p.months, [{ name: "Unités", values: p.unitsByMonth }]) }]}
    />
  );
}

// ------------------------------------------------------------------ deliveries and after-sales

export async function CareStats({ view, ...props }: Scope & { view: "deliveries" | "warranties" }) {
  const { day, start, when, full } = scope(props);
  const c = stats.careStats(await load.loadWarranties(), await load.loadClaims(), await load.loadDocuments(), await load.loadOrders(), day, start);
  if (view === "deliveries") {
    return (
      <StatBlock
        full={full}
        tiles={[
          { label: "À livrer", value: c.toDeliver },
          { label: `Livraisons ${when}`, value: c.delivered },
          { label: "Articles livrés", value: c.deliveredUnits },
          { label: "Délai moyen", value: c.delivered ? days(c.leadDays) : "—", hint: "de la commande au bon de livraison" },
        ]}
        figures={[{ title: "Livraisons par mois", wide: true, chart: columns(c.months, [{ name: "Livraisons", values: c.deliveredByMonth }]) }]}
      />
    );
  }
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: "Garanties en cours", value: c.active },
        { label: "Finissent sous 30 jours", value: c.ending30, hint: `${c.ending90} sous 90 jours`, href: "/admin/garanties?vue=ending" },
        { label: "Expirées", value: c.expired },
        { label: "SAV ouverts", value: c.openClaims, hint: `${c.claims} déclaré(s) ${when}` },
        { label: "Taux de panne", value: percent(c.claimRate), hint: "SAV pour 100 garanties" },
        { label: "Délai de résolution", value: c.fixDays ? days(c.fixDays) : "—" },
      ]}
      figures={[{ title: "SAV par statut", chart: <Bars items={c.claimsByStatus} name={label(CLAIM_STATUS)} /> }]}
    />
  );
}

// ------------------------------------------------------------------ prospects

export async function LeadStats(props: Scope) {
  const { day, start, when, full } = scope(props);
  const l = stats.leadStats(await load.loadLeads(), day, start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Nouveaux ${when}`, value: l.arrived },
        { label: "En cours", value: l.open, hint: `${l.unanswered} sans réponse` },
        { label: "Valeur estimée", value: formatDZD(l.pipeline), hint: "des prospects en cours" },
        { label: "Taux de conversion", value: percent(l.conversion), hint: `${l.won} gagné(s), ${l.lost} perdu(s)` },
        { label: "Relances en retard", value: l.overdue },
        { label: "Âge moyen en cours", value: l.open ? days(l.age) : "—" },
        { label: "Gagné en valeur", value: formatDZD(l.wonValue) },
      ]}
      figures={[
        { title: "Nouveaux et gagnés par mois", wide: true, chart: columns(l.months, [{ name: "Arrivés", color: BLUE, values: l.arrivedByMonth }, { name: "Gagnés", color: ORANGE, values: l.wonByMonth }]) },
        { title: "Par statut", chart: <Bars items={l.byStatus} name={label(LEAD_STATUS)} /> },
        { title: "Par origine", chart: <Bars items={l.bySource} name={label(SOURCE)} /> },
        { title: "Par type", chart: <Bars items={l.byType} name={label(LEAD_TYPE)} /> },
        { title: "Besoins demandés", chart: <Bars items={l.byNeed} /> },
        { title: "Raisons des pertes", chart: <Bars items={l.lostReasons} color={ORANGE} /> },
      ]}
    />
  );
}

export async function OneLeadStats({ leadId }: { leadId: string }) {
  const lead = (await load.loadLeads()).find((l) => l.id === leadId);
  if (!lead) return null;
  const notes = await db.select({ at: leadActivities.createdAt }).from(leadActivities).where(eq(leadActivities.leadId, leadId));
  const day = today();
  const last = notes.map((n) => stats.dayOf(n.at)).sort().at(-1) ?? "";
  return (
    <StatBlock
      tiles={[
        { label: "Âge", value: days(Math.max(0, stats.daysBetween(stats.dayOf(lead.createdAt), day))) },
        { label: "Échanges notés", value: notes.length },
        { label: "Sans nouvelles depuis", value: last ? days(Math.max(0, stats.daysBetween(last, day))) : "—" },
        { label: "Valeur estimée", value: lead.valueCents ? formatDZD(lead.valueCents) : "—" },
      ]}
    />
  );
}

// ------------------------------------------------------------------ projects and marketing

async function work(props: Scope) {
  const { day, start, when, full } = scope(props);
  return { w: stats.workStats(await load.loadProjects(), await load.loadTasks(), await load.loadContent(), await load.loadTransactions(), day, start), when, full };
}

export async function ProjectStats(props: Scope) {
  const { w, when, full } = await work(props);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: "Projets", value: w.projects, hint: `${w.focus} en priorité 1` },
        { label: "À risque ou bloqués", value: w.atRisk, hint: `${w.noNext} sans prochaine action` },
        { label: "Tâches ouvertes", value: w.openTasks, hint: `${w.lateTasks} en retard` },
        { label: `Tâches faites ${when}`, value: w.doneTasks },
      ]}
      figures={[
        { title: "Par étape", chart: <Bars items={w.byStage} name={label(PROJECT_STAGE)} /> },
        { title: "Par santé", chart: <Bars items={w.byHealth} name={label(HEALTH)} /> },
        { title: "Par nature", chart: <Bars items={w.byKind} name={label(PROJECT_KIND)} /> },
        { title: "Tâches ouvertes par domaine", chart: <Bars items={w.tasksByArea} name={label(TASK_AREA)} /> },
        { title: `Encaissé par projet ${when}`, chart: <Bars items={w.projectIncome} format={formatDZD} /> },
        { title: `Dépensé par projet ${when}`, chart: <Bars items={w.projectSpend} format={formatDZD} color={ORANGE} /> },
      ]}
    />
  );
}

export async function OneProjectStats({ projectId }: { projectId: string }) {
  const [tasks, txs, content, leads] = await Promise.all([load.loadTasks(), load.loadTransactions(), load.loadContent(), load.loadLeads()]);
  const mine = tasks.filter((t) => t.projectId === projectId);
  const money = txs.filter((t) => t.projectId === projectId && t.status === "confirmed");
  const income = stats.sum(money.filter((t) => t.direction === "in"), (t) => t.amountCents);
  const spent = stats.sum(money.filter((t) => t.direction === "out"), (t) => t.amountCents);
  const done = mine.filter((t) => t.status === "done").length;
  return (
    <StatBlock
      tiles={[
        { label: "Avancement", value: percent(stats.share(done, mine.length)), hint: `${done} tâche(s) faite(s) sur ${mine.length}` },
        { label: "Tâches en retard", value: mine.filter((t) => t.status !== "done" && t.dueOn && t.dueOn < today()).length },
        { label: "Encaissé", value: formatDZD(income), hint: `dépensé ${formatDZD(spent)}` },
        { label: "Prospects liés", value: leads.filter((l) => l.projectId === projectId).length, hint: `${content.filter((c) => c.projectId === projectId).length} contenu(s)` },
      ]}
      figures={[{ title: "Tâches par statut", chart: <Bars items={stats.tally(mine, (t) => t.status)} name={label(TASK_STATUS)} /> }]}
    />
  );
}

export async function MarketingStats(props: Scope) {
  const { w, when, full } = await work(props);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Publiés ${when}`, value: w.published },
        { label: "Programmés", value: w.scheduled },
        { label: "Idées et brouillons", value: w.ideas },
        { label: `Budget ${when}`, value: formatDZD(w.budget) },
      ]}
      figures={[
        { title: "Publications par mois", chart: columns(w.months, [{ name: "Publiés", values: w.publishedByMonth }]) },
        { title: "Budget par mois", chart: columns(w.months, [{ name: "Budget", values: w.budgetByMonth }], formatDZD) },
        { title: "Par canal", chart: <Bars items={w.byChannel} name={label(CHANNEL)} /> },
        { title: "Par statut", chart: <Bars items={w.byContentStatus} name={label(CONTENT_STATUS)} /> },
      ]}
    />
  );
}

// ------------------------------------------------------------------ online payment, team, documents

export async function PaymentStats(props: Scope) {
  const { start, when, full } = scope(props);
  const p = stats.paymentStats(await load.loadPaymentRequests(), await load.loadAttempts(), start);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: `Payé en ligne ${when}`, value: formatDZD(p.amount), hint: `${p.paid} paiement(s)` },
        { label: "Liens créés", value: p.links, hint: `${p.openLinks} en attente` },
        { label: "Essais de paiement", value: p.tries, hint: `${p.pending} non confirmé(s)` },
        { label: "Taux de réussite", value: percent(p.success), hint: paymentsEnabled() ? "SATIM actif" : "SATIM non configuré" },
      ]}
      figures={[{ title: "Essais par résultat", chart: <Bars items={p.byStatus} name={label({ paid: "Payé", failed: "Refusé", cancelled: "Rejeté", pending: "Non confirmé" })} /> }]}
    />
  );
}

export async function TeamStats(props: Scope) {
  const { day, start, when, full } = scope(props);
  const team = stats.teamStats(await load.loadMembers(), await load.loadOrderEvents(), await load.loadLeads(), await load.loadTasks(), await load.loadDocuments(), day, start);
  const active = team.filter((m) => m.active);
  return (
    <StatBlock
      full={full}
      tiles={[
        { label: "Comptes actifs", value: active.length, hint: `${team.length - active.length} désactivé(s)` },
        { label: `Documents créés ${when}`, value: stats.sum(team, (m) => m.documents) },
        { label: "Tâches assignées ouvertes", value: stats.sum(team, (m) => m.openTasks) },
        { label: "Prospects suivis", value: stats.sum(team, (m) => m.leads) },
      ]}
      figures={[
        {
          title: `Activité par personne ${when}`,
          wide: true,
          chart: (
            <div className="overflow-x-auto">
              <table className="adm-table">
                <thead>
                  <tr>
                    {["Personne", "Documents", "Actions sur commandes", "Prospects", "Tâches ouvertes", "Tâches faites", "Dernière connexion"].map((h) => (
                      <th key={h}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {team.map((m) => (
                    <tr key={m.id}>
                      <td className="font-semibold">{m.name}</td>
                      <td>{m.documents}</td>
                      <td>{m.actions}</td>
                      <td>{m.leads}</td>
                      <td>{m.openTasks}</td>
                      <td>{m.doneTasks}</td>
                      <td>{m.lastLogin ? formatDate(m.lastLogin, true) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
        },
      ]}
    />
  );
}

export async function DocumentStats(props: Scope) {
  const { full } = scope(props);
  const d = stats.documentStats(await load.loadDocuments(), today());
  return (
    <StatBlock
      full={full}
      tiles={[{ label: "Documents émis cette année", value: d.issued, hint: "signés, avec QR code" }]}
      figures={[{ title: "Documents par type cette année", chart: <Bars items={d.byKind} name={label({ request: "Demandes de devis", quote: "Devis", purchase_order: "Bons de commande", delivery_note: "Bons de livraison", invoice: "Factures", credit_note: "Avoirs" })} /> }]}
    />
  );
}

// ------------------------------------------------------------------ one quote, one order

export async function OneQuoteStats({ quote }: { quote: Document }) {
  const day = today();
  const history = stats.quoteStats((await load.loadDocuments()).filter((d) => d.clientId && d.clientId === quote.clientId), day, "");
  const left = quote.data.validUntil ? stats.daysBetween(day, quote.data.validUntil) : null;
  return (
    <StatBlock
      tiles={[
        { label: "Montant HT", value: formatDZD(quote.data.totals.htCents), hint: `TVA ${formatDZD(quote.data.totals.taxCents)}` },
        { label: "Âge", value: days(Math.max(0, stats.daysBetween(stats.issueDay(quote), day))), hint: `${quote.data.lines.length} ligne(s)` },
        { label: "Validité restante", value: left === null ? "—" : left < 0 ? "Expiré" : days(left), hint: DOC_STATUS[quote.status]?.label },
        { label: "Devis de ce client", value: history.issued, hint: `acceptation ${percent(history.acceptance)}` },
      ]}
    />
  );
}

export async function OneOrderStats({ orderId }: { orderId: string }) {
  const [orders, items, txs, docs] = await Promise.all([load.loadOrders(), load.loadOrderItems(), load.loadTransactions(), load.loadDocuments()]);
  const order = orders.find((o) => o.id === orderId);
  if (!order) return null;
  const mine = docs.filter((d) => d.orderId === orderId && d.status !== "cancelled");
  const paid = stats.paidByOrder(txs).get(orderId) ?? 0;
  const lines = items.filter((i) => i.orderId === orderId);
  const units = stats.sum(lines, (i) => i.quantity);
  const delivered = stats.sum(mine.filter((d) => d.kind === "delivery_note" && d.status === "delivered"), (d) => stats.sum(d.data.lines, (l) => l.quantity));
  return (
    <StatBlock
      tiles={[
        { label: "Payé", value: formatDZD(paid), hint: `${percent(stats.share(paid, order.totalCents))} du total` },
        { label: "Reste à payer", value: formatDZD(Math.max(0, order.totalCents - paid)) },
        { label: "Articles", value: units, hint: delivered ? `${Math.min(delivered, units)} livré(s)` : "rien de livré" },
        { label: "Âge de la commande", value: days(Math.max(0, stats.daysBetween(stats.dayOf(order.createdAt), today()))), hint: `${mine.length} document(s)` },
      ]}
    />
  );
}

// ------------------------------------------------------------------ dashboard

export async function DashboardTrends() {
  const day = today();
  const [docs, txs, leads] = await Promise.all([load.loadDocuments(), load.loadTransactions(), load.loadLeads()]);
  const m = stats.moneyStats(docs, txs, day, "");
  const q = stats.quoteStats(docs, day, "");
  const l = stats.leadStats(leads, day, "");
  return (
    <section className="mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="adm-h2">Les 12 derniers mois</h2>
        <Link href="/admin/statistiques" className="text-sm font-semibold text-accent">
          Toutes les statistiques
        </Link>
      </div>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        <figure className="adm-card min-w-0 p-4 lg:col-span-2">
          <figcaption className="mb-3 text-sm font-bold">Facturé et encaissé</figcaption>
          {columns(m.months, [{ name: "Facturé", color: BLUE, values: m.billedByMonth }, { name: "Encaissé", color: ORANGE, values: m.collectedByMonth }], formatDZD)}
        </figure>
        <figure className="adm-card min-w-0 p-4">
          <figcaption className="mb-3 text-sm font-bold">Devis émis et acceptés</figcaption>
          {columns(q.months, [{ name: "Émis", color: BLUE, values: q.issuedByMonth }, { name: "Acceptés", color: ORANGE, values: q.acceptedByMonth }])}
        </figure>
        <figure className="adm-card min-w-0 p-4">
          <figcaption className="mb-3 text-sm font-bold">Nouveaux prospects</figcaption>
          {columns(l.months, [{ name: "Prospects", values: l.arrivedByMonth }])}
        </figure>
      </div>
    </section>
  );
}
