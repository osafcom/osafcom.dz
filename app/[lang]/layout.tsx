import type { Metadata } from "next";
import { Rubik, Cairo } from "next/font/google";
import { notFound } from "next/navigation";
import "../globals.css";
import { Navbar } from "@/components/landing/Navbar";
import { Footer } from "@/components/landing/Footer";
import { getDictionary, isLocale, locales } from "@/lib/dictionary";
import { langAlternates } from "@/lib/routes";

const rubik = Rubik({
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  subsets: ["latin"],
  variable: "--font-rubik",
  display: "swap",
});

const cairo = Cairo({
  weight: ["300", "400", "500", "600", "700", "800", "900"],
  subsets: ["arabic"],
  variable: "--font-cairo",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);

  return {
    metadataBase: new URL("https://v2.osafcom.dz"),
    title: dict.meta.title,
    description: dict.meta.description,
    alternates: langAlternates(),
    openGraph: {
      title: dict.meta.ogTitle,
      description: dict.meta.ogDescription,
      url: "https://v2.osafcom.dz",
      siteName: "OSAFCOM",
      locale: lang,
      type: "website",
    },
  };
}

export default async function RootLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) {
    notFound();
  }

  const dict = await getDictionary(lang);
  const dir = lang === "ar" ? "rtl" : "ltr";

  return (
    <html lang={lang} dir={dir} className={`${rubik.variable} ${cairo.variable}`}>
      <body className="font-sans antialiased">
        <Navbar dict={dict.nav} lang={lang} />
        <main>{children}</main>
        <Footer dict={dict.footer} lang={lang} />
      </body>
    </html>
  );
}
