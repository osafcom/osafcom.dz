import type { Metadata } from "next";
import { CartView } from "@/components/store/cart-view";
import { getDictionary, type Locale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/panier">): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return { title: getDictionary(lang).cart.title, robots: { index: false } };
}

export default async function CartPage({ params }: PageProps<"/[lang]/panier">) {
  const lang = (await params).lang as Locale;
  const t = getDictionary(lang).cart;
  return (
    <div className="wrap py-8 sm:py-12">
      <h1 className="display d-page">{t.title}</h1>
      <CartView lang={lang} t={t} />
    </div>
  );
}
