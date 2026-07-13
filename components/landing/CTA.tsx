import { ArrowRight, ArrowUpRight, Mail, BarChart3 } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary } from "@/lib/dictionary";

interface CTAProps {
  dict: Dictionary["cta"];
}

export function CTA({ dict }: CTAProps) {
  return (
    <section id="contact" className="relative py-24 sm:py-32 px-6 sm:px-8 bg-ink overflow-hidden">
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] bg-brand-blue/[0.06] rounded-full blur-[150px]" />
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-brand-purple/[0.04] rounded-full blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-brand-orange/[0.03] rounded-full blur-[80px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.01)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.01)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <AnimatedSection className="max-w-4xl mx-auto relative z-10">
        <div className="text-center">
          <h2 className="text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-white/80">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gradient-brand-rich">{dict.headlinePart2}</span>
          </h2>

          <p className="text-lg text-gray-500 max-w-xl mx-auto mb-12 leading-relaxed">{dict.subtitle}</p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
            <a
              href="mailto:contact@osafcom.dz"
              className="group inline-flex items-center justify-center gap-3 bg-white text-gray-900 px-8 py-4 rounded-xl font-semibold hover:bg-gray-100 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
            >
              <Mail className="w-5 h-5 text-brand-blue" />
              <div className="text-left">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider font-medium">{dict.emailEyebrow}</div>
                <div className="text-base font-bold -mt-0.5">contact@osafcom.dz</div>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-400 group-hover:translate-x-1 transition-transform" />
            </a>

            <a
              href="https://sys.capital"
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center justify-center gap-3 bg-white/[0.05] border border-white/[0.1] text-white px-8 py-4 rounded-xl font-semibold hover:bg-white/[0.08] transition-all duration-300 hover:-translate-y-0.5 backdrop-blur-sm"
            >
              <BarChart3 className="w-5 h-5 text-brand-purple" />
              <div className="text-left">
                <div className="text-[10px] text-gray-500 uppercase tracking-wider font-medium">{dict.capitalEyebrow}</div>
                <div className="text-base font-bold -mt-0.5">Capital</div>
              </div>
              <ArrowUpRight className="w-4 h-4 text-gray-500 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
            </a>
          </div>

          <div className="border-t border-white/[0.06] pt-8">
            <p className="text-gray-600 text-sm">
              <a href="tel:+213550894348" className="hover:text-gray-400 transition-colors">
                +213 550 89 43 48
              </a>
              <span className="mx-2">·</span>
              {dict.location}
            </p>
          </div>
        </div>
      </AnimatedSection>
    </section>
  );
}
