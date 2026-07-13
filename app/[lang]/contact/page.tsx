import type { Metadata } from "next";
import Link from "next/link";
import { Mail, Phone, MapPin } from "lucide-react";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates, pageHref } from "@/lib/routes";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import { ContactForm } from "@/components/landing/ContactForm";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.contact.hero.titleLine1} ${dict.contact.hero.titleLine2} — OSAFCOM`,
    description: dict.contact.hero.subtitle,
    alternates: langAlternates("contact"),
  };
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { contact, footer } = dict;

  const channels = [
    { icon: Mail, value: "contact@osafcom.dz", href: "mailto:contact@osafcom.dz", ltr: false },
    { icon: Phone, value: "+213 550 89 43 48", href: "tel:+213550894348", ltr: true },
    { icon: MapPin, value: footer.address, href: null, ltr: false },
  ];

  return (
    <>
      {/* Dark hero: headline + direct channels, with extra bottom room for the floating form */}
      <section className="relative overflow-hidden bg-ink pt-32 sm:pt-40 pb-48 sm:pb-56 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0">
          <div className="absolute top-[20%] start-[60%] w-[500px] h-[500px] bg-brand-blue/[0.06] rounded-full blur-[120px]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto grid lg:grid-cols-[3fr_2fr] gap-12 lg:gap-20 items-start">
          <div className="animate-fade-in-up">
            <div className="inline-flex items-center gap-3 border border-white/[0.08] rounded-full px-5 py-2.5 bg-white/[0.02] backdrop-blur-sm mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-blue" />
              </span>
              <span className="text-gray-500 text-sm tracking-wide">{contact.hero.badge}</span>
            </div>

            <h1 className="tracking-tight leading-[0.95] mb-6">
              <span className="block text-white/90 font-extralight text-4xl sm:text-5xl md:text-6xl">
                {contact.hero.titleLine1}
              </span>
              <span className="block w-fit mt-1 font-black text-5xl sm:text-6xl md:text-7xl text-gradient-brand-rich">
                {contact.hero.titleLine2}
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-500 max-w-xl leading-relaxed">{contact.hero.subtitle}</p>
          </div>

          <div className="animate-fade-in-up lg:pt-14">
            <p className="text-gray-600 text-xs font-semibold uppercase tracking-wider mb-6">
              {contact.infoLabel}
            </p>
            <div className="space-y-4">
              {channels.map(({ icon: Icon, value, href, ltr }) => {
                const inner = (
                  <>
                    <span className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center flex-shrink-0">
                      <Icon className="w-5 h-5 text-brand-blue" />
                    </span>
                    <span className="text-gray-400 text-sm leading-snug" dir={ltr ? "ltr" : undefined}>
                      {value}
                    </span>
                  </>
                );
                return href ? (
                  <a key={value} href={href} className="flex items-center gap-4 group hover:opacity-80 transition-opacity">
                    {inner}
                  </a>
                ) : (
                  <div key={value} className="flex items-center gap-4">
                    {inner}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Floating form card overlapping the ink → white boundary */}
      <section className="relative bg-white pb-24 sm:pb-32 px-6 sm:px-8">
        <div className="max-w-2xl mx-auto -mt-32 sm:-mt-36 relative z-10">
          <AnimatedSection>
            <div className="rounded-3xl bg-white shadow-2xl shadow-black/25 overflow-hidden">
              <div className="h-[3px] bg-brand-gradient" />
              <ContactForm dict={contact.form} />
            </div>
            <p className="text-center text-gray-400 text-xs mt-6">
              {contact.privacyNoteBefore}{" "}
              <Link href={pageHref(lang, "privacy")} className="underline hover:text-gray-600 transition-colors">
                {contact.privacyLink}
              </Link>
              .
            </p>
          </AnimatedSection>
        </div>
      </section>
    </>
  );
}
