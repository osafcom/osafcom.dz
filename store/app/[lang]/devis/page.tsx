import type { Metadata } from "next";
import { QuoteForm } from "@/components/store/lead-form";
import { getProductBySlug } from "@/lib/catalog";
import { getDictionary, type Locale } from "@/lib/i18n";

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
  const found = slug ? await getProductBySlug(slug) : null;

  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <h1 className="display d-page">{t.quote.title}</h1>
      <p className="mb-8 mt-4 max-w-2xl text-white/65">{t.quote.lead}</p>
      <QuoteForm
        lang={lang}
        t={t.quote}
        checkout={t.checkout}
        initialItems={found ? [{ productId: found.product.id, name: found.product.name, quantity: 1 }] : []}
        fromCart={search.panier === "1"}
      />
    </div>
  );
}
