"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getValidLocale } from "@/lib/dictionary";
import { homeHref } from "@/lib/routes";
import fr from "@/messages/fr.json";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";

const DICTS = { fr: fr.notFound, en: en.notFound, ar: ar.notFound };

export function NotFoundContent() {
  // usePathname can be null when rendered inside a not-found boundary.
  const pathname = usePathname() ?? "";
  const lang = getValidLocale(pathname.split("/").filter(Boolean)[0] ?? "");
  const dict = DICTS[lang];

  return (
    <section className="relative min-h-screen flex items-center justify-center overflow-hidden bg-ink px-6 sm:px-8">
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
      <div className="absolute inset-0">
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-purple/[0.07] rounded-full blur-[130px]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.015)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.015)_1px,transparent_1px)] bg-[size:64px_64px]" />
      </div>

      <div className="relative z-10 text-center">
        <span
          className="block text-[8rem] sm:text-[12rem] font-black leading-none tracking-tighter text-gradient-brand-rich w-fit mx-auto"
          dir="ltr"
        >
          404
        </span>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-6 mb-3">{dict.title}</h1>
        <p className="text-gray-500 mb-10 max-w-md mx-auto">{dict.subtitle}</p>
        <Link
          href={homeHref(lang)}
          className="group inline-flex items-center gap-3 bg-white text-gray-900 px-7 py-3.5 rounded-xl font-semibold hover:bg-gray-100 transition-all duration-300 hover:-translate-y-0.5"
        >
          <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
          {dict.cta}
        </Link>
      </div>
    </section>
  );
}
