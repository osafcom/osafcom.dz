"use client";

import { useState } from "react";
import {
  Package,
  Wrench,
  MessageSquare,
  Settings,
  GraduationCap,
  TrendingUp,
  FileText,
  Compass,
  Code2,
  PackageCheck,
} from "lucide-react";
import { AnimatedSection } from "@/components/landing/AnimatedSection";
import type { Dictionary } from "@/lib/dictionary";

const PRODUCT_ICONS = [MessageSquare, Settings, GraduationCap, TrendingUp];
const CUSTOM_ICONS = [FileText, Compass, Code2, PackageCheck];

interface ProcessProps {
  dict: Dictionary["process"];
}

export function Process({ dict }: ProcessProps) {
  const [activeTab, setActiveTab] = useState<"produits" | "sur-mesure">("produits");
  const steps = activeTab === "produits" ? dict.productSteps : dict.customSteps;
  const icons = activeTab === "produits" ? PRODUCT_ICONS : CUSTOM_ICONS;

  return (
    <section className="relative py-24 sm:py-32 px-6 sm:px-8 bg-white">
      <div className="max-w-7xl mx-auto">
        <AnimatedSection className="text-center max-w-2xl mx-auto mb-16">
          <div className="inline-flex items-center gap-2 border border-gray-200 rounded-full px-4 py-1.5 mb-8">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{dict.badge}</span>
          </div>

          <h2 className="text-4xl sm:text-5xl tracking-tight leading-[0.95] mb-6">
            <span className="font-extralight text-gray-900">{dict.headlinePart1}</span>
            <br />
            <span className="font-black text-gray-900">{dict.headlinePart2}</span>
          </h2>
        </AnimatedSection>

        <div className="flex justify-center mb-14">
          <div className="inline-flex bg-gray-50 rounded-xl p-1 border border-gray-100">
            <button
              onClick={() => setActiveTab("produits")}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                activeTab === "produits" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Package className="w-4 h-4" />
              {dict.tabProducts}
            </button>
            <button
              onClick={() => setActiveTab("sur-mesure")}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-lg text-sm font-semibold transition-all duration-300 ${
                activeTab === "sur-mesure" ? "bg-white text-gray-900 shadow-sm" : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Wrench className="w-4 h-4" />
              {dict.tabCustom}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-0">
          {steps.map((step, idx) => {
            const Icon = icons[idx];
            return (
              <div key={step.title} className="relative group">
                {idx < steps.length - 1 && (
                  <div className="hidden lg:block absolute top-8 left-[calc(50%+24px)] right-0 h-[1px] bg-gray-200 z-0" />
                )}

                <div className="relative z-10 px-6 py-8 text-center">
                  <div className="relative inline-flex items-center justify-center mb-6">
                    <div className="w-16 h-16 rounded-2xl bg-gray-50 border border-gray-100 flex items-center justify-center group-hover:bg-blue-50 group-hover:border-blue-100 transition-colors duration-300">
                      <Icon className="w-6 h-6 text-gray-400 group-hover:text-brand-blue transition-colors duration-300" />
                    </div>
                    <span className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-gray-900 text-white text-xs font-bold flex items-center justify-center">
                      {idx + 1}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-gray-900 mb-3">{step.title}</h3>
                  <p className="text-gray-500 text-sm leading-relaxed max-w-[240px] mx-auto">{step.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
