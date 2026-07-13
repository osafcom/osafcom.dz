import Image from "next/image";
import { CheckCircle, ShieldCheck } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary } from "@/lib/dictionary";

const CLIENT_LOGOS: (string | null)[] = [null, "/partners/triomphal.jpeg", null];

const ADDITIONAL_PARTNERS = [
  { name: "Al Watania", src: "/partners/al-watania.png" },
  { name: "Top Service Hydra", src: "/partners/top-service-hydra.png" },
];

interface ProofProps {
  dict: Dictionary["proof"];
}

export function Proof({ dict }: ProofProps) {
  return (
    <section id="references" className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto">
        <AnimatedSection className="text-center max-w-2xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-gray-900">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gray-900">{dict.headlinePart2}</span>
          </h2>
        </AnimatedSection>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-20">
          {dict.clients.map((client, idx) => {
            const logo = CLIENT_LOGOS[idx];
            return (
              <AnimatedSection key={client.name} delay={idx * 0.1}>
                <div className="group relative bg-white rounded-2xl p-8 border border-gray-100 hover:border-gray-200 hover:shadow-lg transition-all duration-300 hover:-translate-y-1 h-full flex flex-col">
                  <div className="flex items-center gap-2 mb-6">
                    <span className="bg-blue-50 text-blue-700 text-xs font-bold px-3 py-1 rounded-full">
                      {client.product}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle className="w-3.5 h-3.5 text-green-500" />
                      <span className="text-xs text-green-600 font-medium">{dict.statusLabel}</span>
                    </div>
                  </div>

                  {logo && (
                    <div className="relative h-12 w-32 mb-4">
                      <Image src={logo} alt={client.name} fill className="object-contain object-left" />
                    </div>
                  )}

                  <h3 className="text-lg font-bold text-gray-900 mb-2">{client.name}</h3>
                  <p className="text-gray-500 text-sm">{client.description}</p>

                  <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-brand-gradient scale-x-0 group-hover:scale-x-100 transition-transform duration-500 origin-left rounded-b-2xl" />
                </div>
              </AnimatedSection>
            );
          })}
        </div>

        <AnimatedSection className="grid grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-12 mb-16">
          {dict.metrics.map((metric) => (
            <div key={metric.label} className="text-center">
              <span className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight text-gray-900">
                {metric.value}
              </span>
              <p className="text-gray-900 font-semibold mt-2 text-sm">{metric.label}</p>
              <p className="text-gray-400 text-xs mt-1">{metric.sublabel}</p>
            </div>
          ))}
        </AnimatedSection>

        <AnimatedSection className="mb-16">
          <p className="text-center text-gray-400 text-xs font-semibold uppercase tracking-wider mb-6">
            {dict.alsoTrusted}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            {ADDITIONAL_PARTNERS.map((partner) => (
              <div
                key={partner.name}
                className="relative h-14 w-40 grayscale opacity-60 hover:grayscale-0 hover:opacity-100 transition-all duration-300 bg-gray-50 rounded-xl p-3"
              >
                <Image src={partner.src} alt={partner.name} fill className="object-contain p-2" />
              </div>
            ))}
          </div>
        </AnimatedSection>

        <div className="flex justify-center">
          <div className="inline-flex items-center gap-3 bg-gray-50 border border-gray-100 rounded-2xl px-6 py-4">
            <ShieldCheck className="w-5 h-5 text-green-600 flex-shrink-0" />
            <div>
              <p className="text-gray-900 font-semibold text-sm">{dict.legalTitle}</p>
              <p className="text-gray-400 text-xs">{dict.legalSubtitle}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
