"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/Logo";
import { LocaleSwitcher, setLocaleCookie } from "@/components/landing/LocaleSwitcher";
import type { Dictionary, Locale } from "@/lib/dictionary";
import { homeHref, pageHref, switchLocaleHref } from "@/lib/routes";

interface NavbarProps {
  dict: Dictionary["nav"];
  lang: Locale;
}

const LOCALE_LABELS: Record<Locale, string> = { fr: "Français", en: "English", ar: "العربية" };
const LOCALE_ORDER: Locale[] = ["fr", "en", "ar"];

export function Navbar({ dict, lang }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const home = homeHref(lang);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const navLinks = [
    { label: dict.about, href: pageHref(lang, "about") },
    { label: dict.boutech, href: pageHref(lang, "boutech") },
    { label: dict.services, href: pageHref(lang, "services") },
    { label: dict.blog, href: pageHref(lang, "blog") },
    { label: dict.contact, href: pageHref(lang, "contact") },
  ];

  const linkClass = scrolled ? "text-gray-600 hover:text-gray-900" : "text-gray-400 hover:text-white";

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ${
        scrolled ? "bg-white/80 backdrop-blur-xl shadow-[0_1px_0_rgba(0,0,0,0.04)]" : "bg-transparent"
      }`}
    >
      {!scrolled && <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient" />}

      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="flex justify-between items-center h-16 sm:h-20">
          <Link href={home} className="flex-shrink-0">
            <Logo inverted={!scrolled} />
          </Link>

          <div className="hidden md:flex items-center gap-7">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={`text-sm font-medium transition-colors ${linkClass} ${
                  pathname === link.href ? (scrolled ? "text-gray-900" : "text-white") : ""
                }`}
              >
                {link.label}
              </Link>
            ))}

            <a
              href="https://sys.capital"
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1 text-sm font-medium transition-colors ${linkClass}`}
            >
              {dict.capital}
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>

            <LocaleSwitcher lang={lang} ariaLabel={dict.languageAriaLabel} scrolled={scrolled} />

            <Link
              href={pageHref(lang, "contact")}
              className="bg-gray-900 text-white px-5 py-2 rounded-lg text-sm font-semibold hover:bg-black transition-all duration-200 hover:shadow-lg"
            >
              {dict.cta}
            </Link>
          </div>

          <button
            className="md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label={dict.menuAriaLabel}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? (
              <X className={`w-6 h-6 ${scrolled ? "text-gray-900" : "text-white"}`} />
            ) : (
              <Menu className={`w-6 h-6 ${scrolled ? "text-gray-900" : "text-white"}`} />
            )}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden py-4 border-t border-gray-200/10 bg-white rounded-b-2xl shadow-xl">
            <div className="flex flex-col gap-1 px-2">
              {navLinks.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className="text-gray-700 hover:text-gray-900 transition px-3 py-2.5 text-sm rounded-lg hover:bg-gray-50 font-medium"
                >
                  {link.label}
                </Link>
              ))}
              <a
                href="https://sys.capital"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-900 transition px-3 py-2.5 text-sm rounded-lg hover:bg-gray-50 font-medium"
              >
                {dict.capital} <ArrowUpRight className="w-3.5 h-3.5" />
              </a>
              <div className="h-px bg-gray-100 my-2" />
              <div className="flex items-center gap-2 px-3 py-2">
                {LOCALE_ORDER.map((code) => (
                  <Link
                    key={code}
                    href={switchLocaleHref(pathname, code)}
                    onClick={() => {
                      setLocaleCookie(code);
                      setMobileOpen(false);
                    }}
                    className={`flex-1 text-center py-2 rounded-lg text-xs font-semibold transition-colors ${
                      code === lang ? "bg-gray-900 text-white" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    {LOCALE_LABELS[code]}
                  </Link>
                ))}
              </div>
              <div className="h-px bg-gray-100 my-2" />
              <Link
                href={pageHref(lang, "contact")}
                onClick={() => setMobileOpen(false)}
                className="bg-gray-900 text-white px-4 py-3 rounded-xl text-sm text-center font-semibold mx-2 hover:bg-black transition"
              >
                {dict.cta}
              </Link>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
}
