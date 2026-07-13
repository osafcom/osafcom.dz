import type { Metadata } from "next";
import Image from "next/image";
import { ArrowRight, Check, Minus } from "lucide-react";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates, pageHref } from "@/lib/routes";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import { CTA } from "@/components/landing/CTA";

// Strict light/heavy alternation — the site's two-weight editorial signature.
const WORD_STYLES = [
  "font-extralight text-white/90",
  "font-black text-gradient-brand-rich w-fit",
  "font-extralight text-white/90",
  "font-black text-white",
];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.services.hero.words.join(" ")} — OSAFCOM`,
    description: dict.services.hero.subtitle,
    alternates: langAlternates("services"),
  };
}

export default async function ServicesPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { services } = dict;

  return (
    <>
      {/* Hero — typographic word stack */}
      <section className="relative overflow-hidden bg-ink pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0">
          <div className="absolute bottom-[0%] end-[0%] w-[600px] h-[600px] bg-brand-orange/[0.05] rounded-full blur-[130px]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">
          <div className="animate-fade-in-up">
            <div className="inline-flex items-center gap-3 border border-white/[0.08] rounded-full px-5 py-2.5 bg-white/[0.02] backdrop-blur-sm mb-10">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-orange opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-orange" />
              </span>
              <span className="text-gray-500 text-sm tracking-wide">{services.hero.badge}</span>
            </div>

            <h1 className="tracking-tight leading-[1.05]">
              {services.hero.words.map((word, idx) => (
                <span
                  key={word}
                  className={`block text-5xl sm:text-6xl lg:text-7xl ${WORD_STYLES[idx % WORD_STYLES.length]}`}
                >
                  {word}
                </span>
              ))}
            </h1>

            <p className="mt-8 text-lg sm:text-xl text-gray-500 max-w-md leading-relaxed">
              {services.hero.subtitle}
            </p>

            <a
              href={pageHref(lang, "contact")}
              className="group mt-10 inline-flex items-center gap-3 bg-brand-gradient text-white px-8 py-4 rounded-xl font-semibold transition-all duration-300 hover:shadow-xl hover:shadow-brand-orange/20 hover:-translate-y-0.5"
            >
              {services.hero.cta}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1" />
            </a>
          </div>

          <div className="animate-fade-in-up hidden lg:block justify-self-end w-full max-w-md">
            <div className="relative aspect-[4/5] rounded-3xl overflow-hidden border border-white/10">
              <Image
                src="https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=900&h=1125&fit=crop&q=80"
                alt=""
                fill
                sizes="448px"
                priority
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/80 via-ink/20 to-transparent" />
              <div className="absolute bottom-6 start-6 h-[2px] w-16 bg-brand-gradient rounded-full" />
            </div>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent" />
      </section>

      {/* Offerings — numbered magazine index */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="mb-12">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {services.offeringsLabel}
              </span>
            </div>
          </AnimatedSection>

          <div className="border-t border-gray-200">
            {services.offerings.map((offering, idx) => (
              <AnimatedSection key={offering.title} delay={idx * 0.08}>
                <div className="group grid md:grid-cols-[140px_1fr_1.6fr] gap-4 md:gap-10 items-baseline py-10 border-b border-gray-200 transition-colors duration-300 hover:bg-gray-50/70 md:px-4 md:-mx-4 rounded-2xl">
                  <span
                    className="text-5xl sm:text-6xl font-black leading-none bg-gradient-to-br from-gray-200 to-gray-300 bg-clip-text text-transparent group-hover:from-brand-blue group-hover:to-brand-orange transition-all duration-300"
                    dir="ltr"
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-gray-900">{offering.title}</h3>
                  <p className="text-gray-500 text-lg leading-relaxed">{offering.description}</p>
                </div>
              </AnimatedSection>
            ))}
          </div>

          <AnimatedSection className="mt-16">
            <div className="relative aspect-[16/7] sm:aspect-[21/7] rounded-3xl overflow-hidden">
              <Image
                src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1600&h=560&fit=crop&q=80"
                alt=""
                fill
                sizes="(max-width: 1152px) 100vw, 1152px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-ink/20 to-transparent" />
              <div className="absolute bottom-5 start-6 h-[2px] w-16 bg-brand-gradient rounded-full" />
            </div>
          </AnimatedSection>
        </div>
      </section>

      {/* DAAS model — intro + comparison panel */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="max-w-2xl mb-16">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {services.comparison.label}
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95] mb-6">
              <span className="font-extralight text-gray-900">{services.comparison.title1}</span>
              <br />
              <span className="font-black text-gray-900">{services.comparison.title2}</span>
            </h2>
            <p className="text-lg text-gray-500 leading-relaxed">
              <span className="font-semibold text-gray-700">{services.introTitle1}</span>{" "}
              <span className="font-semibold text-gray-700">{services.introTitle2}</span>{" "}
              {services.introDescription}
            </p>
          </AnimatedSection>

          <div className="grid md:grid-cols-2 gap-5 items-stretch">
            <AnimatedSection>
              <div className="rounded-3xl bg-white border border-gray-200 p-8 sm:p-10 h-full">
                <h3 className="text-lg font-bold text-gray-400 uppercase tracking-wider mb-8">
                  {services.comparison.inHouse.heading}
                </h3>
                <ul className="space-y-5">
                  {services.comparison.inHouse.rows.map((row) => (
                    <li key={row} className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-gray-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                        <Minus className="w-3.5 h-3.5 text-gray-400" />
                      </span>
                      <span className="text-gray-500 leading-relaxed">{row}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </AnimatedSection>

            <AnimatedSection delay={0.12}>
              <div className="rounded-3xl bg-brand-gradient p-[2px] h-full shadow-xl shadow-brand-purple/15">
                <div className="rounded-[calc(1.5rem-2px)] bg-ink p-8 sm:p-10 h-full">
                  <h3 className="text-lg font-bold text-gradient-brand-rich uppercase tracking-wider mb-8 w-fit">
                    {services.comparison.daas.heading}
                  </h3>
                  <ul className="space-y-5">
                    {services.comparison.daas.rows.map((row) => (
                      <li key={row} className="flex items-start gap-3">
                        <span className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="w-3.5 h-3.5 text-brand-blue" />
                        </span>
                        <span className="text-gray-300 leading-relaxed">{row}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </AnimatedSection>
          </div>

          <AnimatedSection className="mt-16 flex items-center justify-center gap-6">
            <div aria-hidden className="hidden sm:block h-[2px] w-16 bg-gradient-to-r from-transparent to-brand-purple/40 rounded-full" />
            <p className="text-gray-400 text-sm font-semibold uppercase tracking-[0.2em] text-center">
              {services.processLabel}
            </p>
            <div aria-hidden className="hidden sm:block h-[2px] w-16 bg-gradient-to-l from-transparent to-brand-purple/40 rounded-full" />
          </AnimatedSection>
        </div>
      </section>

      <CTA dict={dict.cta} />
    </>
  );
}
