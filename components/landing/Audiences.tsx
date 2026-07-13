import { Building2, Rocket, ShieldCheck, ArrowRight, ArrowUpRight } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary, Locale } from "@/lib/dictionary";
import { pageHref } from "@/lib/routes";

interface AudiencesProps {
  dict: Dictionary["audiences"];
  lang: Locale;
}

export function Audiences({ dict, lang }: AudiencesProps) {
  const AUDIENCE_META = [
    { icon: Building2, href: "https://sys.capital", external: true, gradient: "from-brand-blue to-brand-purple" },
    { icon: Rocket, href: pageHref(lang, "services"), external: false, gradient: "from-brand-purple to-brand-magenta" },
    { icon: ShieldCheck, href: pageHref(lang, "contact"), external: false, gradient: "from-brand-orange to-brand-red" },
  ];

  return (
    <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-ink overflow-hidden">
      <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-brand-blue/[0.05] rounded-full blur-[120px]" />
      <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-brand-magenta/[0.04] rounded-full blur-[100px]" />

      <div className="max-w-7xl mx-auto relative">
        <AnimatedSection className="max-w-2xl mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 border border-white/[0.08] rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-purple" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-white/80">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gradient-brand-rich">{dict.headlinePart2}</span>
          </h2>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {dict.items.map((audience, idx) => {
            const meta = AUDIENCE_META[idx];
            const Icon = meta.icon;
            return (
              <AnimatedSection key={audience.title} delay={idx * 0.1}>
                <div className="group relative bg-white/[0.03] border border-white/[0.06] rounded-3xl p-8 sm:p-10 hover:bg-white/[0.06] hover:border-white/[0.1] transition-all duration-500 hover:-translate-y-1 flex flex-col h-full">
                  <div className="flex items-center gap-3 mb-8">
                    <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${meta.gradient} flex items-center justify-center`}>
                      <Icon className="w-5 h-5 text-white" />
                    </div>
                    <span className="text-gray-600 text-xs font-bold uppercase tracking-widest">{audience.label}</span>
                  </div>

                  <div className="mb-6">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tight">{audience.stat}</span>
                    <span className="block text-gray-600 text-sm mt-1">{audience.statLabel}</span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-bold text-white mb-4">{audience.title}</h3>

                  <p className="text-gray-500 leading-relaxed mb-8 flex-grow">{audience.description}</p>

                  <a
                    href={meta.href}
                    target={meta.external ? "_blank" : undefined}
                    rel={meta.external ? "noopener noreferrer" : undefined}
                    className="group/btn inline-flex items-center gap-2 text-sm font-semibold text-blue-400 hover:text-blue-300 transition-colors"
                  >
                    {audience.cta}
                    {meta.external ? (
                      <ArrowUpRight className="w-4 h-4 group-hover/btn:translate-x-1 group-hover/btn:-translate-y-1 transition-transform" />
                    ) : (
                      <ArrowRight className="w-4 h-4 group-hover/btn:translate-x-1 transition-transform" />
                    )}
                  </a>
                </div>
              </AnimatedSection>
            );
          })}
        </div>
      </div>
    </section>
  );
}
