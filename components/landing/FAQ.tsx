"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary } from "@/lib/dictionary";

interface FAQProps {
  dict: Dictionary["faq"];
}

export function FAQ({ dict }: FAQProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <section id="faq" className="relative py-24 sm:py-32 px-6 sm:px-8 bg-mist">
      <div className="max-w-3xl mx-auto">
        <AnimatedSection className="text-center mb-14">
          <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-gray-900">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gray-900">{dict.headlinePart2}</span>
          </h2>
        </AnimatedSection>

        <div className="space-y-3">
          {dict.items.map((faq, idx) => (
            <AnimatedSection
              key={faq.q}
              delay={idx * 0.05}
              className="bg-white rounded-2xl border border-gray-100 overflow-hidden transition-all duration-200 hover:border-gray-200"
            >
              <button
                onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                className="w-full px-6 py-5 text-left flex justify-between items-center gap-4"
                aria-expanded={openFaq === idx}
              >
                <span className="text-base font-semibold text-gray-900 leading-snug">{faq.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-gray-400 transition-transform duration-300 flex-shrink-0 ${
                    openFaq === idx ? "rotate-180" : ""
                  }`}
                />
              </button>
              <div className={`overflow-hidden transition-all duration-300 ${openFaq === idx ? "max-h-96" : "max-h-0"}`}>
                <div className="px-6 pb-5">
                  <div className="h-px bg-gray-100 mb-4" />
                  <p className="text-gray-500 leading-relaxed text-sm">{faq.a}</p>
                </div>
              </div>
            </AnimatedSection>
          ))}
        </div>
      </div>
    </section>
  );
}
