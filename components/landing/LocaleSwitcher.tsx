"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe } from "lucide-react";
import type { Locale } from "@/lib/dictionary";
import { switchLocaleHref } from "@/lib/routes";

const LANGUAGE_LABELS: Record<Locale, string> = { fr: "Français", en: "English", ar: "العربية" };
const LANGUAGE_SHORT: Record<Locale, string> = { fr: "FR", en: "EN", ar: "AR" };
const LOCALE_ORDER: Locale[] = ["fr", "en", "ar"];

export function setLocaleCookie(locale: Locale) {
  document.cookie = `NEXT_LOCALE=${locale}; path=/; max-age=31536000`;
}

interface LocaleSwitcherProps {
  lang: Locale;
  ariaLabel: string;
  scrolled: boolean;
}

export function LocaleSwitcher({ lang, ariaLabel, scrolled }: LocaleSwitcherProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label={ariaLabel}
        aria-expanded={open}
        className={`flex items-center gap-1.5 text-sm font-medium transition-colors ${
          scrolled ? "text-gray-500 hover:text-gray-900" : "text-gray-500 hover:text-white"
        }`}
      >
        <Globe className="w-3.5 h-3.5" />
        {LANGUAGE_SHORT[lang]}
      </button>

      {open && (
        <div className="absolute top-full end-0 mt-3 w-40 bg-white rounded-2xl shadow-2xl shadow-black/10 border border-gray-100 py-2 z-50">
          {LOCALE_ORDER.map((code) => (
            <Link
              key={code}
              href={switchLocaleHref(pathname, code)}
              onClick={() => {
                setLocaleCookie(code);
                setOpen(false);
              }}
              className={`flex items-center justify-between px-4 py-2.5 text-sm hover:bg-gray-50 transition-colors ${
                code === lang ? "text-gray-900 font-semibold" : "text-gray-600"
              }`}
            >
              {LANGUAGE_LABELS[code]}
              {code === lang && <span className="w-1.5 h-1.5 rounded-full bg-brand-blue" />}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
