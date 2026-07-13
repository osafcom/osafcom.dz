import type { Metadata } from "next";
import {
  ArrowRight,
  Store,
  CreditCard,
  Truck,
  Boxes,
  BadgePercent,
  MapPin,
  Package,
} from "lucide-react";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates, pageHref } from "@/lib/routes";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import { StorefrontIllustration } from "@/components/landing/StorefrontIllustration";
import { CTA } from "@/components/landing/CTA";

const FEATURE_ICONS = [Store, CreditCard, Truck, Boxes, BadgePercent];

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.boutech.hero.titleLine1} ${dict.boutech.hero.titleLine2} — OSAFCOM`,
    description: dict.boutech.hero.subtitle,
    alternates: langAlternates("boutech"),
  };
}

function FeatureVignette({ idx }: { idx: number }) {
  return (
    <div
      aria-hidden
      className="rounded-3xl bg-white border border-gray-100 shadow-lg shadow-gray-200/50 h-56 sm:h-64 flex items-center justify-center overflow-hidden"
    >
      {idx === 0 && (
        <div className="w-48">
          <div className="h-2 w-20 bg-gray-200 rounded-full mb-3" />
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((t) => (
              <div key={t} className="rounded-lg border border-gray-100 p-1.5">
                <div className={`aspect-square rounded-md ${t === 1 ? "bg-brand-gradient opacity-80" : "bg-gray-100"}`} />
                <div className="h-1.5 w-3/4 bg-gray-200 rounded-full mt-1.5" />
              </div>
            ))}
          </div>
          <div className="h-2 w-32 bg-gray-100 rounded-full mt-3" />
        </div>
      )}
      {idx === 1 && (
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-16 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
              <img src="/payments/cib.svg" alt="" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="h-10 w-16 bg-gray-50 border border-gray-100 rounded-lg flex items-center justify-center p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- keep both marks consistent */}
              <img src="/payments/baridimob.png" alt="" className="max-h-full max-w-full object-contain" />
            </div>
          </div>
          <div className="rounded-xl bg-brand-gradient px-8 py-3 shadow-lg shadow-brand-purple/25">
            <div className="h-2 w-16 bg-white/80 rounded-full" />
          </div>
        </div>
      )}
      {idx === 2 && (
        <div className="relative w-56 flex items-center justify-between">
          <div className="w-10 h-10 rounded-xl bg-gray-900 flex items-center justify-center">
            <Package className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 border-t-2 border-dashed border-gray-300 mx-2 relative">
            <span className="absolute top-1/2 start-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-brand-purple" />
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-gradient flex items-center justify-center">
            <MapPin className="w-5 h-5 text-white" />
          </div>
        </div>
      )}
      {idx === 3 && (
        <div className="flex items-end gap-3 h-28">
          {[60, 90, 45, 75].map((h, i) => (
            <div key={i} className="w-8 rounded-t-lg bg-gradient-to-t from-brand-blue to-brand-purple" style={{ height: `${h}%`, opacity: 0.5 + i * 0.13 }} />
          ))}
        </div>
      )}
      {idx === 4 && (
        <span className="text-7xl sm:text-8xl font-black text-gradient-brand-rich leading-none" dir="ltr">
          0%
        </span>
      )}
    </div>
  );
}

export default async function BouTechPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { boutech } = dict;

  return (
    <>
      {/* Hero — split: copy / storefront illustration */}
      <section className="relative overflow-hidden bg-ink pt-32 pb-20 sm:pt-40 sm:pb-28 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0">
          <div className="absolute top-[10%] -start-[10%] w-[500px] h-[500px] bg-brand-magenta/[0.06] rounded-full blur-[120px]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto grid lg:grid-cols-2 gap-16 lg:gap-12 items-center">
          <div className="animate-fade-in-up">
            <div className="inline-flex items-center gap-3 border border-white/[0.08] rounded-full px-5 py-2.5 bg-white/[0.02] backdrop-blur-sm mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-magenta opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-magenta" />
              </span>
              <span className="text-gray-500 text-sm tracking-wide">{boutech.hero.badge}</span>
            </div>

            <h1 className="tracking-tight leading-[0.95] mb-6">
              <span className="block text-white/90 font-extralight text-4xl sm:text-5xl md:text-6xl">
                {boutech.hero.titleLine1}
              </span>
              <span className="block w-fit mt-1 font-black text-5xl sm:text-6xl md:text-7xl text-gradient-brand-rich">
                {boutech.hero.titleLine2}
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-500 max-w-xl leading-relaxed mb-10">
              {boutech.hero.subtitle}
            </p>

            <a
              href={pageHref(lang, "contact")}
              className="group inline-flex items-center gap-3 bg-brand-gradient text-white px-8 py-4 rounded-xl font-semibold transition-all duration-300 hover:shadow-xl hover:shadow-brand-purple/25 hover:-translate-y-0.5"
            >
              {boutech.hero.cta}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1" />
            </a>
          </div>

          <div className="animate-fade-in-up max-w-md w-full mx-auto lg:mx-0 lg:justify-self-end">
            <StorefrontIllustration illu={boutech.hero.illu} />
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-white to-transparent" />
      </section>

      {/* Merchant flow — 3 oversized numbered steps with connectors */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="text-center max-w-2xl mx-auto mb-16">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-magenta" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {boutech.steps.label}
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95]">
              <span className="font-extralight text-gray-900">{boutech.steps.title1}</span>{" "}
              <span className="font-black text-gray-900">{boutech.steps.title2}</span>
            </h2>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto_1fr] gap-8 md:gap-6 items-start">
            {boutech.steps.items.map((step, idx) => (
              <div key={step.title} className="contents">
                {idx > 0 && (
                  <div className="hidden md:flex items-center justify-center pt-10" aria-hidden>
                    <ArrowRight className="w-6 h-6 text-gray-300 rtl:rotate-180" />
                  </div>
                )}
                <AnimatedSection delay={idx * 0.12} className="text-center md:text-start">
                  <span
                    className="block text-6xl sm:text-7xl font-black leading-none bg-gradient-to-br from-gray-200 to-gray-300 bg-clip-text text-transparent mb-4"
                    dir="ltr"
                  >
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <h3 className="text-xl font-bold text-gray-900 mb-3">{step.title}</h3>
                  <p className="text-gray-500 leading-relaxed">{step.desc}</p>
                </AnimatedSection>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features — zigzag rows with vignettes */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
        <div className="max-w-6xl mx-auto">
          <AnimatedSection className="max-w-2xl mb-16 sm:mb-20">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {boutech.introLabel}
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95] mb-6">
              <span className="font-extralight text-gray-900">{boutech.introTitle1}</span>
              <br />
              <span className="font-black text-gray-900">{boutech.introTitle2}</span>
            </h2>
            <p className="text-lg text-gray-500 leading-relaxed">{boutech.introDescription}</p>
          </AnimatedSection>

          <div className="space-y-16 sm:space-y-24">
            {boutech.features.map((feature, idx) => {
              const Icon = FEATURE_ICONS[idx];
              return (
                <AnimatedSection key={feature.title}>
                  <div className="grid md:grid-cols-2 gap-8 md:gap-16 items-center">
                    <div className={idx % 2 === 1 ? "md:order-2" : ""}>
                      <div className="w-11 h-11 rounded-xl bg-white border border-gray-200 shadow-sm flex items-center justify-center mb-5">
                        <Icon className="w-5 h-5 text-brand-purple" />
                      </div>
                      <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-4">{feature.title}</h3>
                      <p className="text-gray-500 text-lg leading-relaxed max-w-md">{feature.description}</p>
                    </div>
                    <div className={idx % 2 === 1 ? "md:order-1" : ""}>
                      <FeatureVignette idx={idx} />
                    </div>
                  </div>
                </AnimatedSection>
              );
            })}
          </div>
        </div>
      </section>

      {/* No-commission band — dark statement */}
      <section className="relative py-24 sm:py-28 px-6 sm:px-8 bg-ink overflow-hidden">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-brand-magenta/[0.06] rounded-full blur-[140px]" />
        <AnimatedSection className="relative z-10 max-w-3xl mx-auto text-center">
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight text-gradient-brand-rich leading-[1.05] mb-6 w-fit mx-auto">
            {boutech.band.statement}
          </h2>
          <p className="text-lg text-gray-500 leading-relaxed mb-10 max-w-xl mx-auto">{boutech.band.sub}</p>

          <div className="flex items-center justify-center gap-3 mb-10">
            <div className="h-10 w-16 bg-white rounded-lg flex items-center justify-center p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- local SVG */}
              <img src="/payments/cib.svg" alt="CIB" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="h-10 w-16 bg-white rounded-lg flex items-center justify-center p-1.5">
              {/* eslint-disable-next-line @next/next/no-img-element -- keep both marks consistent */}
              <img src="/payments/baridimob.png" alt="BaridiMob" className="max-h-full max-w-full object-contain" />
            </div>
          </div>

          <a
            href={pageHref(lang, "contact")}
            className="group inline-flex items-center gap-3 bg-white text-gray-900 px-8 py-4 rounded-xl font-semibold hover:bg-gray-100 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
          >
            {boutech.band.cta}
            <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1" />
          </a>
        </AnimatedSection>
      </section>

      <CTA dict={dict.cta} />
    </>
  );
}
