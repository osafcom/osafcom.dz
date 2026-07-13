import type { Metadata } from "next";
import Image from "next/image";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates } from "@/lib/routes";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import { CTA } from "@/components/landing/CTA";

const PARTNER_LOGOS = [
  { name: "Triomphal Business Machines", src: "/partners/triomphal.jpeg" },
  { name: "Al Watania", src: "/partners/al-watania.png" },
  { name: "Top Service Hydra", src: "/partners/top-service-hydra.png" },
];

const ROMAN = ["I", "II", "III"];
// Rows from this index onward are registry codes — forced LTR so bidi
// text doesn't scramble them in Arabic.
const REGISTRY_ROWS_FROM = 5;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.about.hero.titleLine1} ${dict.about.hero.titleLine2} — OSAFCOM`,
    description: dict.about.hero.subtitle,
    alternates: langAlternates("about"),
  };
}

export default async function AboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { about } = dict;
  const pillars = [about.mission, about.vision, about.values];

  return (
    <>
      {/* Hero — ghost founding-year watermark, asymmetric */}
      <section className="relative overflow-hidden bg-ink pt-36 pb-24 sm:pt-44 sm:pb-32 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0">
          <div className="absolute top-[20%] -start-[10%] w-[500px] h-[500px] bg-brand-blue/[0.07] rounded-full blur-[120px]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
        </div>

        <span
          aria-hidden
          className="pointer-events-none select-none absolute -bottom-10 end-0 font-black leading-none tracking-tighter text-white/[0.04] text-[11rem] sm:text-[16rem] lg:text-[22rem]"
          dir="ltr"
        >
          2021
        </span>

        <div className="relative z-10 max-w-7xl mx-auto">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-3 border border-white/[0.08] rounded-full px-5 py-2.5 bg-white/[0.02] backdrop-blur-sm mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-blue" />
              </span>
              <span className="text-gray-500 text-sm tracking-wide">{about.hero.badge}</span>
            </div>

            <h1 className="tracking-tight leading-[0.95] mb-6">
              <span className="block text-white/90 font-extralight text-4xl sm:text-5xl md:text-6xl">
                {about.hero.titleLine1}
              </span>
              <span className="block w-fit mt-1 font-black text-5xl sm:text-6xl md:text-7xl text-gradient-brand-rich">
                {about.hero.titleLine2}
              </span>
            </h1>

            <p className="text-lg sm:text-xl text-gray-500 max-w-xl leading-relaxed">{about.hero.subtitle}</p>
          </div>
        </div>
      </section>

      {/* Story — sticky rail + large editorial type */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_2fr] gap-12 lg:gap-20 items-start">
          <AnimatedSection className="lg:sticky lg:top-32">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {about.story.label}
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl tracking-tight leading-[0.98]">
              <span className="font-extralight text-gray-900">{about.story.title1}</span>
              <br />
              <span className="font-black text-gray-900">{about.story.title2}</span>
            </h2>
            <div className="mt-8 h-[2px] w-24 bg-brand-gradient rounded-full" />
            <div className="relative mt-10 aspect-[4/5] max-w-xs rounded-3xl overflow-hidden hidden lg:block">
              <Image
                src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?w=600&h=750&fit=crop&q=80"
                alt=""
                fill
                sizes="320px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-brand-purple/30 to-transparent" />
            </div>
          </AnimatedSection>

          <div className="space-y-10">
            {about.story.paragraphs.map((paragraph, idx) => (
              <AnimatedSection key={paragraph} delay={idx * 0.1}>
                <p
                  className={`leading-relaxed ${
                    idx === 0
                      ? "text-2xl sm:text-3xl font-light text-gray-900"
                      : "text-lg sm:text-xl text-gray-600"
                  }`}
                >
                  {paragraph}
                </p>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>

      {/* Timeline — vertical gradient rail with milestones */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
        <div className="max-w-4xl mx-auto">
          <AnimatedSection className="mb-16">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {about.timeline.label}
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95]">
              <span className="font-extralight text-gray-900">{about.timeline.title1}</span>{" "}
              <span className="font-black text-gray-900">{about.timeline.title2}</span>
            </h2>
          </AnimatedSection>

          <div className="relative">
            <div
              aria-hidden
              className="absolute top-1 bottom-1 start-[7px] w-[2px] rounded-full bg-gradient-to-b from-brand-blue via-brand-purple to-brand-orange"
            />
            <ol className="space-y-12">
              {about.timeline.milestones.map((milestone, idx) => (
                <AnimatedSection key={milestone.title} delay={idx * 0.08}>
                  <li className="relative ps-12">
                    <span className="absolute start-0 top-1 w-4 h-4 rounded-full bg-white border-[3px] border-brand-purple shadow-[0_0_0_4px_rgba(107,70,184,0.12)]" />
                    {milestone.year && (
                      <span className="inline-block text-xs font-bold uppercase tracking-widest text-gradient-brand mb-2">
                        {milestone.year}
                      </span>
                    )}
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-2">{milestone.title}</h3>
                    <p className="text-gray-500 leading-relaxed max-w-2xl">{milestone.desc}</p>
                  </li>
                </AnimatedSection>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Pillars — dark band, three columns, gradient hairlines, roman numerals */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-ink overflow-hidden">
        <div className="absolute top-0 end-0 w-[500px] h-[500px] bg-brand-purple/[0.05] rounded-full blur-[120px]" />
        <div className="max-w-6xl mx-auto relative">
          <AnimatedSection className="mb-16 sm:mb-20">
            <div className="inline-flex items-center gap-2 border border-white/[0.08] rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-magenta" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {about.pillarsLabel}
              </span>
            </div>
            <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95]">
              <span className="font-extralight text-white/80">{about.pillarsTitle1}</span>
              <br />
              <span className="font-black text-gradient-brand-rich">{about.pillarsTitle2}</span>
            </h2>
          </AnimatedSection>

          <div className="grid grid-cols-1 md:grid-cols-[1fr_2px_1fr_2px_1fr] gap-10 md:gap-8 items-stretch">
            {pillars.map((pillar, idx) => (
              <div key={pillar.title} className="contents">
                {idx > 0 && (
                  <div
                    aria-hidden
                    className="hidden md:block w-[2px] bg-gradient-to-b from-transparent via-brand-purple/40 to-transparent"
                  />
                )}
                <AnimatedSection delay={idx * 0.12}>
                  <span className="block text-6xl font-black text-white/[0.08] leading-none mb-6" aria-hidden>
                    {ROMAN[idx]}
                  </span>
                  <h3 className="text-2xl font-bold text-white mb-4">{pillar.title}</h3>
                  <p className="text-gray-500 leading-relaxed">{pillar.description}</p>
                </AnimatedSection>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fiche d'identité — official spec sheet */}
      <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white">
        <div className="max-w-3xl mx-auto">
          <AnimatedSection className="mb-12">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-6">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
                {about.identity.label}
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl tracking-tight leading-[0.98]">
              <span className="font-extralight text-gray-900">{about.identity.title1}</span>{" "}
              <span className="font-black text-gray-900">{about.identity.title2}</span>
            </h2>
          </AnimatedSection>

          <AnimatedSection>
            <dl className="rounded-3xl border border-gray-200 overflow-hidden">
              <div className="h-[3px] bg-brand-gradient" />
              {about.identity.rows.map((row, idx) => (
                <div
                  key={row.label}
                  className={`grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-1 sm:gap-6 px-6 py-4 ${
                    idx !== about.identity.rows.length - 1 ? "border-b border-gray-100" : ""
                  } ${idx % 2 === 1 ? "bg-gray-50/60" : "bg-white"}`}
                >
                  <dt className="text-gray-400 text-xs font-semibold uppercase tracking-wider self-center">
                    {row.label}
                  </dt>
                  <dd
                    className="text-gray-900 text-sm font-medium tabular-nums"
                    dir={idx >= REGISTRY_ROWS_FROM ? "ltr" : undefined}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </AnimatedSection>

          <AnimatedSection className="mt-20">
            <p className="text-center text-gray-400 text-xs font-semibold uppercase tracking-wider mb-6">
              {about.trustedLabel}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-4">
              {PARTNER_LOGOS.map((partner) => (
                <div
                  key={partner.name}
                  className="relative h-14 w-40 grayscale opacity-60 hover:grayscale-0 hover:opacity-100 transition-all duration-300 bg-gray-50 rounded-xl p-3"
                >
                  <Image src={partner.src} alt={partner.name} fill className="object-contain p-2" />
                </div>
              ))}
            </div>
          </AnimatedSection>
        </div>
      </section>

      <CTA dict={dict.cta} />
    </>
  );
}
