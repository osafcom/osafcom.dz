import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { CartProvider } from "@/components/store/cart";
import { Footer } from "@/components/store/footer";
import { Header } from "@/components/store/header";
import { TabBar } from "@/components/store/tab-bar";
import { getDictionary, isLocale, locales } from "@/lib/i18n";
import { getSettings } from "@/lib/settings";
import { storeUrl } from "@/lib/site";
import "../globals.css";

export const dynamic = "force-dynamic";

export const viewport: Viewport = { themeColor: "#0b0b0e", colorScheme: "dark" };

export async function generateMetadata({ params }: LayoutProps<"/[lang]">): Promise<Metadata> {
  const { lang } = await params;
  if (!isLocale(lang)) return {};
  const t = getDictionary(lang).meta;
  return {
    metadataBase: new URL(storeUrl()),
    title: { default: t.title, template: "%s · OSAFCOM Store" },
    description: t.description,
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])) },
    openGraph: { siteName: "OSAFCOM Store", type: "website", locale: lang },
  };
}

export default async function StoreLayout({ children, params }: LayoutProps<"/[lang]">) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = getDictionary(lang);
  const store = await getSettings();

  return (
    <html lang={lang} dir={lang === "ar" ? "rtl" : "ltr"}>
      <body className="bg-night font-sans text-[#f3f3f0] antialiased">
        <CartProvider cartHref={`/${lang}/panier`} labels={{ added: t.product.added, view: t.nav.cart, close: t.nav.close }}>
          <Header lang={lang} t={t.nav} searchPlaceholder={t.shop.search} />
          <main className="min-h-[75vh] pt-[4.25rem]">{children}</main>
          <Footer lang={lang} t={t} store={store} />
          <TabBar lang={lang} t={t.nav} />
        </CartProvider>
      </body>
    </html>
  );
}
