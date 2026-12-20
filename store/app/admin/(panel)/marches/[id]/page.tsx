import { count, eq } from "drizzle-orm";
import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { consultations, markets, purchases } from "@/lib/db/schema";
import { formatDate, isUuid, today } from "@/lib/forms";
import { marketSales } from "@/lib/market-sales";
import { STAGE, deadlines, phaseOf } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { Execution } from "./_tabs/execution";
import { Files } from "./_tabs/files";
import { Info } from "./_tabs/info";
import { Overview } from "./_tabs/overview";
import { Prices } from "./_tabs/prices";
import { Purchases } from "./_tabs/purchases";
import { Results } from "./_tabs/results";
import { Sales } from "./_tabs/sales";

export const metadata: Metadata = { title: "Marché" };

const TABS = [
  ["suivi", "Suivi"],
  ["dossier", "Dossier"],
  ["prix", "Prix"],
  ["resultats", "Résultats"],
  ["ventes", "Ventes"],
  ["execution", "Exécution"],
  ["achats", "Achats"],
  ["infos", "Infos"],
] as const;

export default async function Market({ params, searchParams }: PageProps<"/admin/marches/[id]">) {
  const user = await requireUser();
  const { id } = await params;
  const [m] = isUuid(id) ? await db.select().from(markets).where(eq(markets.id, id)) : [];
  if (!m) notFound();
  const asked = (await searchParams).onglet;
  const tab = TABS.find(([key]) => key === asked)?.[0] ?? "suivi";
  const [salesOf, [bought], [compared]] = await Promise.all([
    marketSales(m.id),
    db.select({ n: count() }).from(purchases).where(eq(purchases.marketId, m.id)),
    db.select({ n: count() }).from(consultations).where(eq(consultations.marketId, m.id)),
  ]);
  const sales = salesOf(m.id);
  const next = deadlines(m, today())[0];
  const done = m.checklist.filter((c) => c.done).length;
  const badge: Partial<Record<(typeof TABS)[number][0], string>> = {
    dossier: m.checklist.length ? `${done}/${m.checklist.length}` : "",
    ventes: sales.orders.length ? String(sales.orders.length) : "",
    achats: bought.n + compared.n ? String(bought.n + compared.n) : "",
  };

  const summary: [string, string, string | undefined][] = [
    [phaseOf(m.stage).label, STAGE[m.stage], next && `${next.label} : ${formatDate(next.date)}`],
    [m.contractCents ? "Montant du marché" : "Notre offre TTC", formatDZD(m.contractCents || m.offerCents), m.estimatedCents ? `estimé ${formatDZD(m.estimatedCents)}` : undefined],
    ["Facturé", formatDZD(sales.invoicedCents), sales.live ? `commandé ${formatDZD(sales.orderedCents)}` : "aucune commande"],
    ["Encaissé", formatDZD(sales.collectedCents), sales.invoicedCents > sales.collectedCents ? `reste ${formatDZD(sales.invoicedCents - sales.collectedCents)}` : undefined],
  ];

  return (
    <>
      <PageHeader title={m.title} subtitle={[m.authority, m.lot, m.contractNumber ? (/^BC/i.test(m.contractNumber) ? m.contractNumber : `contrat ${m.contractNumber}`) : m.reference && `avis ${m.reference}`].filter(Boolean).join(" · ")}>
        <Link href="/admin/marches" className="adm-btn max-sm:!hidden">
          <ArrowLeft className="size-4" />
          Tous les marchés
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />

      <dl className="adm-card mb-4 grid grid-cols-2 gap-x-4 gap-y-3 p-4 sm:grid-cols-4">
        {summary.map(([label, value, hint]) => (
          <div key={label}>
            <dt className="adm-muted text-[0.68rem] font-semibold tracking-wide uppercase">{label}</dt>
            <dd className="font-extrabold sm:text-lg">{value}</dd>
            {hint && <dd className="adm-muted text-xs">{hint}</dd>}
          </div>
        ))}
      </dl>

      <nav aria-label="Sections du marché" className="no-print mb-5 grid grid-cols-4 gap-1 rounded-2xl border border-black/10 bg-white p-1 lg:flex">
        {TABS.map(([key, label]) => (
          <Link key={key} href={`/admin/marches/${m.id}?onglet=${key}`} scroll={false} aria-current={tab === key ? "page" : undefined} className="flex min-h-11 flex-col items-center justify-center rounded-xl px-1 py-1.5 text-center text-xs leading-tight font-semibold text-black/60 hover:bg-black/5 aria-[current=page]:bg-coal aria-[current=page]:text-white lg:flex-1 lg:flex-row lg:gap-1.5 lg:text-sm">
            {label}
            {badge[key] && <span className="text-[0.65rem] text-accent lg:text-xs">{badge[key]}</span>}
          </Link>
        ))}
      </nav>

      {tab === "suivi" && <Overview m={m} sales={sales} />}
      {tab === "dossier" && <Files m={m} />}
      {tab === "prix" && <Prices m={m} />}
      {tab === "resultats" && <Results m={m} />}
      {tab === "ventes" && <Sales m={m} sales={sales} />}
      {tab === "execution" && <Execution m={m} sales={sales} />}
      {tab === "achats" && <Purchases m={m} sales={sales} />}
      {tab === "infos" && <Info m={m} owner={user.role === "owner"} />}
    </>
  );
}
