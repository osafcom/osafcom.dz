import { Globe, Layers, Users, Compass, ArrowRight } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary, Locale } from "@/lib/dictionary";
import { pageHref } from "@/lib/routes";

const REASON_META = [
  { icon: Globe, gradient: "from-brand-blue to-brand-purple", span: "md:col-span-2 md:row-span-1" },
  { icon: Layers, gradient: "from-brand-purple to-brand-magenta", span: "md:col-span-1 md:row-span-2" },
  { icon: Users, gradient: "from-brand-orange to-brand-red", span: "md:col-span-1 md:row-span-1" },
  { icon: Compass, gradient: "from-gray-800 to-gray-900", span: "md:col-span-1 md:row-span-1" },
];

interface WhyUsProps {
  dict: Dictionary["whyUs"];
  lang: Locale;
}

export function WhyUs({ dict, lang }: WhyUsProps) {
  return (
    <section id="pourquoi" className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
      <div className="max-w-7xl mx-auto">
        <AnimatedSection className="max-w-2xl mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-gray-900">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gray-900">{dict.headlinePart2}</span>
          </h2>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 md:grid-rows-2 gap-4 sm:gap-5">
          {dict.reasons.map((reason, idx) => {
            const meta = REASON_META[idx];
            const Icon = meta.icon;
            return (
              <AnimatedSection key={reason.title} delay={idx * 0.1} className={meta.span}>
                <div
                  className={`group relative rounded-3xl overflow-hidden bg-gradient-to-br ${meta.gradient} p-8 sm:p-10 flex flex-col justify-between min-h-[220px] h-full transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl`}
                >
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.04)_1px,transparent_0)] bg-[size:20px_20px]" />

                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-5">
                      <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white backdrop-blur-sm">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-white/50 text-xs font-bold uppercase tracking-widest">{reason.label}</span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-4">{reason.title}</h3>
                  </div>

                  <p className="relative z-10 text-white/60 leading-relaxed max-w-md">{reason.desc}</p>
                </div>
              </AnimatedSection>
            );
          })}
        </div>

        <div className="mt-10 text-center">
          <a
            href={pageHref(lang, "about")}
            className="inline-flex items-center gap-2 text-brand-blue font-semibold hover:text-brand-purple transition-colors group"
          >
            {dict.learnMore}
            <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
          </a>
        </div>
      </div>
    </section>
  );
}
