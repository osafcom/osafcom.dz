import { ArrowRight, ArrowUpRight, BarChart3, ShoppingBag, Code2 } from "lucide-react";
import type { Dictionary } from "@/lib/dictionary";

const VENTURE_ICONS = [BarChart3, ShoppingBag, Code2];

interface HeroProps {
  dict: Dictionary["hero"];
}

export function Hero({ dict }: HeroProps) {
  return (
    <section className="relative min-h-screen flex flex-col justify-center overflow-hidden bg-ink">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />

      <div className="absolute inset-0">
        <div className="absolute top-[20%] -left-[10%] w-[600px] h-[600px] bg-brand-blue/[0.08] rounded-full blur-[120px]" />
        <div className="absolute bottom-[10%] right-[5%] w-[500px] h-[500px] bg-brand-purple/[0.06] rounded-full blur-[100px]" />
        <div className="absolute top-[60%] left-[40%] w-[300px] h-[300px] bg-brand-orange/[0.05] rounded-full blur-[80px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <div className="relative max-w-7xl mx-auto px-6 sm:px-8 lg:px-12 w-full py-32">
        <div className="animate-fade-in-up">
          <div className="mb-10 sm:mb-14">
            <div className="inline-flex items-center gap-3 border border-white/[0.08] rounded-full px-5 py-2.5 bg-white/[0.02] backdrop-blur-sm">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-brand-blue opacity-60" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-brand-blue" />
              </span>
              <span className="text-gray-500 text-sm tracking-wide">{dict.badge}</span>
            </div>
          </div>

          <div className="mb-8">
            <h1 className="tracking-tight leading-[0.92]">
              <span className="block text-white/90 font-extralight text-5xl sm:text-6xl md:text-7xl lg:text-[5.5rem]">
                {dict.titleLine1}
              </span>
              <span className="block w-fit mt-1 sm:mt-2 font-black text-5xl sm:text-7xl md:text-8xl lg:text-[6.5rem] text-gradient-brand-rich">
                {dict.titleLine2}
              </span>
            </h1>
          </div>

          <p className="text-lg sm:text-xl text-gray-500 max-w-xl leading-relaxed mb-12 sm:mb-14">
            {dict.subtitleBefore} <span className="text-gray-300">{dict.subtitleHighlight}</span>
            {dict.subtitleAfter}
          </p>

          <div className="flex flex-col sm:flex-row gap-4 mb-16 sm:mb-20">
            <a
              href="https://sys.capital"
              target="_blank"
              rel="noopener noreferrer"
              className="group relative inline-flex items-center justify-center gap-3 bg-brand-gradient text-white px-8 py-4 rounded-xl font-semibold text-base sm:text-lg transition-all duration-300 hover:shadow-xl hover:shadow-brand-blue/20 hover:-translate-y-0.5"
            >
              {dict.ctaPrimary}
              <ArrowUpRight className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform duration-200" />
            </a>

            <a
              href="#contact"
              className="group inline-flex items-center justify-center gap-3 border border-white/[0.12] text-gray-400 px-8 py-4 rounded-xl font-semibold text-base sm:text-lg hover:text-gray-200 hover:bg-white/[0.04] hover:border-white/20 transition-all duration-300 hover:-translate-y-0.5 backdrop-blur-sm"
            >
              {dict.ctaSecondary}
              <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-200" />
            </a>
          </div>

          <div className="flex flex-wrap gap-3 mb-16">
            {dict.ventures.map((venture, i) => {
              const Icon = VENTURE_ICONS[i];
              return (
                <div
                  key={venture.name}
                  className="group flex items-center gap-3 bg-white/[0.03] border border-white/[0.06] rounded-full px-5 py-2.5 hover:bg-white/[0.06] hover:border-white/[0.1] transition-all duration-300 cursor-default"
                >
                  <Icon className="w-4 h-4 text-gray-600 group-hover:text-brand-blue transition-colors duration-300" />
                  <span className="text-white/80 text-sm font-medium">{venture.name}</span>
                  <span className="text-gray-700 text-sm hidden sm:inline">{venture.desc}</span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
            {dict.trust.map((item) => (
              <div key={item} className="flex items-center gap-2.5">
                <div className="w-1 h-1 rounded-full bg-brand-gradient" />
                <span className="text-gray-600 text-sm">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-mist to-transparent" />
    </section>
  );
}
