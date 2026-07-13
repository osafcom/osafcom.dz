import Image from "next/image";
import { BarChart3, ShoppingBag, Code2, ArrowRight, ArrowUpRight } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary, Locale } from "@/lib/dictionary";
import { pageHref } from "@/lib/routes";

interface VenturesProps {
  dict: Dictionary["ventures"];
  lang: Locale;
}

export function Ventures({ dict, lang }: VenturesProps) {
  const VENTURE_META = [
    {
      icon: BarChart3,
      gradient: "from-brand-blue to-brand-purple",
      href: "https://sys.capital",
      external: true,
      wide: true,
      image: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&h=600&fit=crop&q=80",
    },
    {
      icon: ShoppingBag,
      gradient: "from-brand-purple to-brand-magenta",
      href: pageHref(lang, "boutech"),
      external: false,
      wide: false,
      image: "https://images.unsplash.com/photo-1556740738-b6a63e27c4df?w=800&h=600&fit=crop&q=80",
    },
    {
      icon: Code2,
      gradient: "from-brand-orange to-brand-red",
      href: pageHref(lang, "services"),
      external: false,
      wide: false,
      image: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=800&h=600&fit=crop&q=80",
    },
  ];

  return (
    <section id="ventures" className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
      <div className="max-w-7xl mx-auto">
        <AnimatedSection className="max-w-2xl mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-gray-900">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gradient-brand">{dict.headlinePart2}</span>
          </h2>

          <p className="text-lg sm:text-xl text-gray-500 leading-relaxed">{dict.subtitle}</p>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          {dict.items.map((venture, idx) => {
            const meta = VENTURE_META[idx];
            const Icon = meta.icon;
            return (
              <AnimatedSection key={venture.name} delay={idx * 0.1} className={meta.wide ? "md:col-span-2" : ""}>
                <a
                  href={meta.href}
                  target={meta.external ? "_blank" : undefined}
                  rel={meta.external ? "noopener noreferrer" : undefined}
                  className={`group relative rounded-3xl overflow-hidden transition-all duration-500 hover:-translate-y-1 hover:shadow-2xl min-h-[320px] bg-gradient-to-br ${meta.gradient} p-8 sm:p-10 flex flex-col justify-between h-full`}
                >
                  <Image
                    src={meta.image}
                    alt=""
                    fill
                    sizes={meta.wide ? "(max-width: 768px) 100vw, 1200px" : "(max-width: 768px) 100vw, 50vw"}
                    className="absolute inset-0 object-cover opacity-40 group-hover:opacity-50 group-hover:scale-[1.03] transition-all duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/60 to-black/30" />
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.06)_1px,transparent_0)] bg-[size:24px_24px]" />

                  <div className="relative z-10">
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-sm">
                        <Icon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-white/60 text-sm font-bold uppercase tracking-widest">
                        {venture.name}
                      </span>
                    </div>

                    <h3 className="text-2xl sm:text-3xl font-bold text-white leading-tight mb-4 max-w-lg">
                      {venture.headline}
                    </h3>

                    <p className="text-white/60 leading-relaxed max-w-md mb-6">{venture.description}</p>
                  </div>

                  <div className="relative z-10">
                    <div className="flex flex-wrap gap-2 mb-6">
                      {venture.features.map((feature) => (
                        <span
                          key={feature}
                          className="text-xs font-medium text-white/70 bg-white/10 backdrop-blur-sm rounded-full px-3 py-1.5"
                        >
                          {feature}
                        </span>
                      ))}
                    </div>

                    <span className="inline-flex items-center gap-2 text-white text-sm font-semibold">
                      {venture.cta}
                      {meta.external ? (
                        <ArrowUpRight className="w-4 h-4 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />
                      ) : (
                        <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      )}
                    </span>
                  </div>
                </a>
              </AnimatedSection>
            );
          })}
        </div>
      </div>
    </section>
  );
}
