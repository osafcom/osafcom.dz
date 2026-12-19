import { and, asc, count, desc, eq, gte, inArray, isNotNull, lte, ne, notInArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Empty, Flash, PageHeader, Stat } from "@/components/admin/ui";
import { declarations, stateOf } from "@/lib/accounting/g50";
import { loadFacts } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents, leads, markets, orders, products, projects, tasks, transactions, warranties, warrantyClaims } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { HEALTH, LEAD_STATUS, ORDER_STATUS, PROJECT_STAGE } from "@/lib/labels";
import { deadlines } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { monthName } from "@/lib/stats/compute";
import { DashboardTrends } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Tableau de bord" };

const OPEN_LEADS = ["new", "contacted", "qualified", "proposal"] as const;

export default async function Dashboard({ searchParams }: PageProps<"/admin">) {
  const user = await requireUser();
  const day = today();
  const monthStart = `${day.slice(0, 8)}01`;

  const [money, newOrders, pipeline, stockOut, followUps, dueTasks, focus, recent, erpFailed, productCount] = await Promise.all([
    db
      .select({ direction: transactions.direction, total: sql<string>`coalesce(sum(${transactions.amountCents}), 0)` })
      .from(transactions)
      .where(and(eq(transactions.status, "confirmed"), sql`${transactions.occurredOn} >= ${monthStart}`))
      .groupBy(transactions.direction),
    db.select().from(orders).where(eq(orders.status, "new")).orderBy(desc(orders.createdAt)).limit(6),
    db
      .select({ n: count(), value: sql<string>`coalesce(sum(${leads.valueCents}), 0)` })
      .from(leads)
      .where(inArray(leads.status, [...OPEN_LEADS])),
    db.select({ n: count() }).from(products).where(and(eq(products.active, true), eq(products.stock, 0))),
    db
      .select()
      .from(leads)
      .where(and(inArray(leads.status, [...OPEN_LEADS]), sql`(${leads.status} = 'new' or ${leads.followUpOn} <= ${day})`))
      .orderBy(asc(leads.followUpOn), desc(leads.createdAt))
      .limit(8),
    db
      .select({ task: tasks, project: projects.name, slug: projects.slug })
      .from(tasks)
      .leftJoin(projects, eq(projects.id, tasks.projectId))
      .where(and(ne(tasks.status, "done"), isNotNull(tasks.dueOn), lte(tasks.dueOn, day)))
      .orderBy(asc(tasks.dueOn))
      .limit(8),
    db.select().from(projects).where(and(eq(projects.priority, 1), notInArray(projects.stage, ["paused"]))).orderBy(asc(projects.name)),
    db.select().from(orders).orderBy(desc(orders.createdAt)).limit(5),
    db.select({ n: count() }).from(orders).where(eq(orders.erpState, "failed")),
    db.select({ n: count() }).from(products),
  ]);

  const soon = new Date(Date.parse(`${day}T12:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10);
  const [requests, [quotes], [billing], toDeliver, claims, [ending]] = await Promise.all([
    db.select().from(documents).where(and(eq(documents.kind, "request"), eq(documents.status, "received"))).orderBy(asc(documents.createdAt)).limit(6),
    db
      .select({ n: count(), value: sql<string>`coalesce(sum(${documents.totalCents}), 0)` })
      .from(documents)
      .where(and(eq(documents.kind, "quote"), eq(documents.status, "sent"), sql`(${documents.validUntil} is null or ${documents.validUntil} >= ${day})`)),
    db
      .select({
        billed: sql<string>`coalesce(sum(case when ${documents.createdAt} >= ${monthStart} then ${documents.totalCents} else 0 end), 0)`,
        due: sql<string>`coalesce(sum(greatest(0, ${documents.totalCents} - coalesce((select sum(case when t.direction = 'in' then t.amount_cents else -t.amount_cents end) from transactions t where t.order_id = ${documents.orderId} and t.status = 'confirmed'), 0))), 0)`,
      })
      .from(documents)
      .where(and(eq(documents.kind, "invoice"), eq(documents.status, "issued"))),
    db.select().from(documents).where(and(eq(documents.kind, "delivery_note"), eq(documents.status, "prepared"))).orderBy(asc(documents.createdAt)).limit(6),
    db
      .select({ claim: warrantyClaims, name: warranties.name })
      .from(warrantyClaims)
      .innerJoin(warranties, eq(warranties.id, warrantyClaims.warrantyId))
      .where(inArray(warrantyClaims.status, ["open", "diagnosing", "repairing"]))
      .orderBy(asc(warrantyClaims.openedAt))
      .limit(5),
    db.select({ n: count() }).from(warranties).where(and(gte(warranties.endsOn, day), lte(warranties.endsOn, soon))),
  ]);

  const income = Number(money.find((m) => m.direction === "in")?.total ?? 0);
  const spent = Number(money.find((m) => m.direction === "out")?.total ?? 0);
  // A quote request already appears under "to quote".
  const openFollowUps = followUps.filter((l) => !(l.type === "quote" && requests.some((r) => r.leadId === l.id)));
  const todo = newOrders.length + openFollowUps.length + dueTasks.length + requests.length + toDeliver.length + claims.length;

  // Returns past their date, and tender dates within two weeks.
  const [facts, tenders] = await Promise.all([loadFacts(), db.select().from(markets).where(notInArray(markets.stage, ["lost", "abandoned"]))]);
  const late = declarations(facts.sales, facts.purchases, facts.movements, { startMonth: facts.tax.startMonth, openingCreditCents: facts.tax.openingVatCreditCents, until: day }).filter(
    (d) => stateOf(d, facts.filings.find((f) => f.kind === "g50" && f.period === d.month), day) === "late",
  );
  const horizon = new Date(Date.parse(`${day}T12:00:00Z`) + 14 * 86_400_000).toISOString().slice(0, 10);
  const coming = tenders.flatMap((m) => deadlines(m, day).filter((x) => x.date <= horizon).map((x) => ({ ...x, m }))).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);

  return (
    <>
      <PageHeader title={`Bonjour ${user.name.split(" ")[0]}`} subtitle="Ce qui demande votre attention aujourd’hui." />
      <Flash searchParams={searchParams} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Encaissé ce mois" value={formatDZD(income)} hint={`Dépenses : ${formatDZD(spent)}`} href="/admin/finances" />
        <Stat label="Facturé ce mois" value={formatDZD(Number(billing.billed))} hint={`À encaisser : ${formatDZD(Number(billing.due))}`} href="/admin/factures" />
        <Stat label="Devis en attente" value={quotes.n} hint={formatDZD(Number(quotes.value))} href="/admin/devis?statut=sent" />
        <Stat label="Commandes à confirmer" value={newOrders.length === 6 ? "6+" : newOrders.length} href="/admin/commandes?statut=new" />
        <Stat label="Prospects ouverts" value={pipeline[0].n} hint={`Valeur estimée : ${formatDZD(Number(pipeline[0].value))}`} href="/admin/prospects" />
        <Stat label="Produits en rupture" value={stockOut[0].n} hint={`${productCount[0].n} au catalogue`} href="/admin/produits?stock=out" />
        <Stat label="Garanties finissant" value={ending.n} hint="dans 30 jours" href="/admin/garanties?vue=ending" />
      </div>

      {erpFailed[0].n > 0 && (
        <p className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {erpFailed[0].n} commande(s) n’ont pas pu être envoyées à l’ERP.{" "}
          <Link href="/admin/commandes?erp=failed" className="font-semibold underline">
            Voir
          </Link>
        </p>
      )}

      {late.length > 0 && (
        <p role="alert" className="mt-4 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          <strong>G50 en retard :</strong> {late.map((d) => monthName(d.month, true)).join(", ")} — TVA à payer {formatDZD(late.reduce((sum, d) => sum + d.dueCents, 0))}.{" "}
          <Link href="/admin/declarations" className="font-semibold underline">
            Voir les déclarations
          </Link>
        </p>
      )}
      {coming.length > 0 && (
        <ul className="mt-4 grid gap-1 rounded-xl border border-sky-300 bg-sky-50 px-4 py-3 text-sm text-sky-950">
          {coming.map((c, i) => (
            <li key={i}>
              <strong>{formatDate(c.date)}</strong> · {c.label} ·{" "}
              <Link href={`/admin/marches/${c.m.id}`} className="underline">
                {c.m.authority} — {c.m.title}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <Card title="Focus (priorité 1)" action={<Link href="/admin/projets" className="text-sm font-semibold text-accent">Tous les projets</Link>}>
          {focus.length > 3 && (
            <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {focus.length} projets en priorité 1. Gardez-en 3 au maximum, sinon rien n’avance.
            </p>
          )}
          {focus.length === 0 ? (
            <Empty>
              Aucun projet prioritaire. <Link href="/admin/projets" className="font-semibold text-accent">Choisissez-en 3.</Link>
            </Empty>
          ) : (
            <ul className="grid gap-3">
              {focus.map((p) => (
                <li key={p.id} className="rounded-xl border border-black/5 bg-paper/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/projets/${p.slug}`} className="font-semibold hover:text-accent">
                      {p.name}
                    </Link>
                    <Badge>{PROJECT_STAGE[p.stage]}</Badge>
                    <Badge tone={HEALTH[p.health].tone}>{HEALTH[p.health].label}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm">
                    {p.nextAction ? (
                      <>
                        <span className="adm-muted">Prochaine action : </span>
                        {p.nextAction}
                        {p.nextActionDue && <span className={p.nextActionDue <= day ? "font-semibold text-rose-700" : "adm-muted"}> · {formatDate(p.nextActionDue)}</span>}
                      </>
                    ) : (
                      <span className="font-semibold text-amber-700">Aucune prochaine action définie.</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`À faire${todo ? ` (${todo})` : ""}`}>
          {!todo && <Empty>Rien en retard. Bon moment pour prospecter ou publier.</Empty>}
          <ul className="grid gap-2 text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3">
                <Link href={`/admin/devis/nouveau?demande=${r.id}`} className="hover:text-accent">
                  Chiffrer la demande <strong>{r.number}</strong> · {r.data.buyer.name}
                </Link>
                <Badge tone="orange">Devis</Badge>
              </li>
            ))}
            {toDeliver.map((n) => (
              <li key={n.id} className="flex items-center justify-between gap-3">
                <Link href={n.orderId ? `/admin/commandes/${n.orderId}` : "/admin/livraisons"} className="hover:text-accent">
                  Livrer <strong>{n.number}</strong> · {n.data.buyer.name}
                </Link>
                <Badge tone="blue">Livraison</Badge>
              </li>
            ))}
            {claims.map(({ claim, name }) => (
              <li key={claim.id} className="flex items-center justify-between gap-3">
                <Link href="/admin/garanties" className="hover:text-accent">
                  SAV : <strong>{name}</strong> · {claim.description.slice(0, 50)}
                </Link>
                <Badge tone="purple">Garantie</Badge>
              </li>
            ))}
            {newOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3">
                <Link href={`/admin/commandes/${o.id}`} className="hover:text-accent">
                  Confirmer la commande <strong>{o.reference}</strong> · {o.customerName}
                </Link>
                <span className="shrink-0 font-semibold">{formatDZD(o.totalCents)}</span>
              </li>
            ))}
            {openFollowUps.map((l) => (
              <li key={l.id} className="flex items-center justify-between gap-3">
                <Link href={`/admin/prospects/${l.id}`} className="hover:text-accent">
                  {l.status === "new" ? "Répondre à" : "Relancer"} <strong>{l.name}</strong>
                  {l.company && ` · ${l.company}`}
                </Link>
                <Badge tone={LEAD_STATUS[l.status].tone}>{LEAD_STATUS[l.status].label}</Badge>
              </li>
            ))}
            {dueTasks.map(({ task, project, slug }) => (
              <li key={task.id} className="flex items-center justify-between gap-3">
                <Link href={slug ? `/admin/projets/${slug}` : "/admin/projets"} className="hover:text-accent">
                  {task.title}
                  {project && <span className="adm-muted"> · {project}</span>}
                </Link>
                <span className="shrink-0 text-rose-700">{formatDate(task.dueOn)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Dernières commandes" className="xl:col-span-2" action={<Link href="/admin/commandes" className="text-sm font-semibold text-accent">Tout voir</Link>}>
          {recent.length === 0 ? (
            <Empty>Pas encore de commande.</Empty>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {recent.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 py-2.5">
                  <Link href={`/admin/commandes/${o.id}`} className="font-mono font-semibold hover:text-accent">
                    {o.reference}
                  </Link>
                  <span className="flex-1">{o.customerName}</span>
                  <span className="adm-muted">{formatDate(o.createdAt, true)}</span>
                  <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                  <span className="w-28 text-end font-semibold">{formatDZD(o.totalCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <DashboardTrends />
    </>
  );
}
