import type { Metadata } from "next";
import Link from "next/link";
import { CareStats, CatalogStats, ClientStats, DocumentStats, LeadStats, MarketingStats, MoneyStats, OrderStats, PaymentStats, ProjectStats, QuoteStats, SalesStats, TeamStats } from "@/components/admin/stats";
import { PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { PERIODS, periodFrom } from "@/lib/stats/compute";

export const metadata: Metadata = { title: "Statistiques" };

export default async function Statistics({ searchParams }: PageProps<"/admin/statistiques">) {
  await requireUser();
  const period = periodFrom((await searchParams).periode);
  const props = { period, full: true };
  const sections: [string, string, React.ReactNode][] = [
    ["argent", "Argent", <MoneyStats key="money" {...props} />],
    ["devis", "Devis", <QuoteStats key="quotes" {...props} />],
    ["commandes", "Commandes", <OrderStats key="orders" {...props} />],
    ["ventes", "Ce qui se vend", <SalesStats key="sales" {...props} />],
    ["clients", "Clients", <ClientStats key="clients" {...props} />],
    ["catalogue", "Catalogue et stock", <CatalogStats key="catalog" {...props} />],
    ["livraisons", "Livraisons", <CareStats key="deliveries" view="deliveries" {...props} />],
    ["garanties", "Garanties et SAV", <CareStats key="warranties" view="warranties" {...props} />],
    ["prospects", "Prospects", <LeadStats key="leads" {...props} />],
    ["projets", "Projets et tâches", <ProjectStats key="projects" {...props} />],
    ["marketing", "Marketing", <MarketingStats key="marketing" {...props} />],
    ["paiement", "Paiement en ligne", <PaymentStats key="payments" {...props} />],
    ["equipe", "Équipe", <TeamStats key="team" {...props} />],
    ["documents", "Documents", <DocumentStats key="documents" {...props} />],
  ];

  return (
    <>
      <PageHeader title="Statistiques" subtitle="Tout ce que le Hub sait, sur la période choisie.">
        <nav aria-label="Période" className="flex flex-wrap gap-1.5">
          {PERIODS.map(([key, name]) => (
            <Link key={key} href={`/admin/statistiques?periode=${key}`} aria-current={key === period ? "true" : undefined} className={`adm-btn ${key === period ? "adm-btn-dark" : ""}`}>
              {name}
            </Link>
          ))}
        </nav>
      </PageHeader>
      <nav aria-label="Sections" className="no-print -mx-1 mb-5 flex gap-1 overflow-x-auto px-1 pb-1 text-sm">
        {sections.map(([id, title]) => (
          <a key={id} href={`#${id}`} className="whitespace-nowrap rounded-full border border-black/10 bg-white px-3 py-1.5 font-semibold hover:border-accent">
            {title}
          </a>
        ))}
      </nav>
      {sections.map(([id, title, content]) => (
        <section key={id} id={id} className="mb-8 scroll-mt-4">
          <h2 className="adm-h2 mb-3 text-lg">{title}</h2>
          {content}
        </section>
      ))}
    </>
  );
}
