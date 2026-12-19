import type { Metadata } from "next";
import { QuoteBuilder } from "@/components/store/quote-builder";
import { getProductBySlug, hasProducts, listServices } from "@/lib/catalog";
import { getDictionary, type Locale } from "@/lib/i18n";
import { wilayas } from "@/lib/wilayas";

export async function generateMetadata({ params }: PageProps<"/[lang]/devis">): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  const t = getDictionary(lang).quote;
  return { title: t.title, description: t.lead };
}

export default async function QuotePage({ params, searchParams }: PageProps<"/[lang]/devis">) {
  const lang = (await params).lang as Locale;
  const search = await searchParams;
  const t = getDictionary(lang);
  const slug = String(search.produit ?? "");
  const [found, services, goods] = await Promise.all([slug ? getProductBySlug(slug) : null, listServices(), hasProducts()]);
  const localName = (p: (typeof services)[number]) => (lang === "ar" ? p.nameAr : lang === "en" ? p.nameEn : "") || p.name;

  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <h1 className="display d-page">{t.quote.title}</h1>
      <p className="mb-8 mt-4 max-w-2xl text-white/65">{t.quote.lead}</p>
      <QuoteBuilder
        lang={lang}
        t={t.quote}
        services={services.map((s) => ({ id: s.id, name: localName(s), summary: (lang === "ar" ? s.summaryAr : lang === "en" ? s.summaryEn : s.summaryFr) || s.summaryFr, unit: s.unit }))}
        initialItems={found ? [{ productId: found.product.id, name: found.product.name, quantity: 1 }] : []}
        searchable={goods}
        fromCart={search.panier === "1"}
        wilayas={wilayas.map((w) => ({ code: w.code, name: lang === "ar" ? w.ar : w.fr }))}
      />
    </div>
  );
}
