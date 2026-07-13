import { FileSpreadsheet, EyeOff, Ban } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary } from "@/lib/dictionary";

const PAIN_POINT_ICONS = [FileSpreadsheet, EyeOff, Ban];

interface ProblemProps {
  dict: Dictionary["problem"];
}

export function Problem({ dict }: ProblemProps) {
  return (
    <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-16 lg:gap-24 items-start">
          <AnimatedSection className="lg:sticky lg:top-32">
            <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-8">
              <div className="w-1.5 h-1.5 rounded-full bg-brand-orange" />
              <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
            </div>

            <div className="mb-6">
              <span className="text-[8rem] sm:text-[10rem] lg:text-[12rem] font-black leading-none tracking-tighter bg-gradient-to-br from-gray-900 via-gray-800 to-gray-600 bg-clip-text text-transparent">
                {dict.stat}
              </span>
            </div>

            <p className="text-2xl sm:text-3xl text-gray-900 font-light leading-snug max-w-md">
              {dict.statSentenceBefore} <span className="font-bold">{dict.statSentenceBold}</span>
            </p>

            <div className="mt-8 h-[2px] w-24 bg-brand-gradient rounded-full" />
          </AnimatedSection>

          <div className="space-y-0">
            {dict.painPoints.map((point, idx) => {
              const Icon = PAIN_POINT_ICONS[idx];
              return (
                <AnimatedSection
                  key={point.label}
                  delay={idx * 0.1}
                  className={`group relative py-10 ${idx !== dict.painPoints.length - 1 ? "border-b border-gray-100" : ""}`}
                >
                  <div className="flex items-start gap-6">
                    <div className="flex-shrink-0 mt-1">
                      <div className="w-12 h-12 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center group-hover:bg-blue-50 group-hover:border-blue-100 transition-colors duration-300">
                        <Icon className="w-5 h-5 text-gray-400 group-hover:text-brand-blue transition-colors duration-300" />
                      </div>
                    </div>
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2 block">
                        {point.label}
                      </span>
                      <h3 className="text-xl sm:text-2xl font-bold text-gray-900 mb-3 leading-tight">
                        {point.title}
                      </h3>
                      <p className="text-gray-500 leading-relaxed max-w-md">{point.description}</p>
                    </div>
                  </div>
                </AnimatedSection>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
