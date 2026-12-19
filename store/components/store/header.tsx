"use client";

import { Menu, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { locales, type Locale } from "@/lib/i18n/config";
import { websiteUrl } from "@/lib/website";
import { useCart } from "./cart";

type Nav = { home: string; shop: string; quote: string; track: string; cart: string; site: string; menu: string; search: string; close: string; projects: string; services: string };

const names: Record<Locale, string> = { fr: "FR", ar: "ع", en: "EN" };

export function Header({ lang, t, searchPlaceholder }: { lang: Locale; t: Nav; searchPlaceholder: string }) {
  const pathname = usePathname();
  const { count } = useCart();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const links = [
    { href: `/${lang}/boutique`, label: t.shop },
    { href: `/${lang}/devis`, label: t.quote },
    { href: `/${lang}/suivi`, label: t.track },
  ];
  const switchTo = (locale: Locale) => pathname.replace(/^\/[a-z]{2}(?=\/|$)/, `/${locale}`);
  const active = (href: string) => pathname.startsWith(href);

  const search = (className: string) => (
    <form action={`/${lang}/boutique`} role="search" className={className}>
      <label className="relative block">
        <span className="sr-only">{t.search}</span>
        <Search className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-white/40" />
        <input name="q" type="search" placeholder={searchPlaceholder} className="input !rounded-full !py-2 !ps-10 !text-sm" />
      </label>
    </form>
  );

  return (
    <header className="no-print fixed inset-x-0 top-0 z-50 border-b border-white/[0.06] bg-night/85 backdrop-blur-xl">
      <div className="wrap flex h-[4.25rem] items-center gap-4 lg:gap-8">
        <a href={websiteUrl(lang)} className="flex shrink-0 items-center gap-2.5" aria-label="OSAFCOM">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" className="h-5 w-auto" />
          <span className="label rounded-full border border-accent/50 px-2 py-0.5 text-accent">Store</span>
        </a>
        <nav className="hidden items-center gap-6 text-sm lg:flex">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={active(l.href) ? "page" : undefined} className="whitespace-nowrap text-white/65 transition-colors hover:text-white aria-[current=page]:text-white">
              {l.label}
            </Link>
          ))}
          {(["projects", "services"] as const).map((page) => (
            <a key={page} href={websiteUrl(lang, page)} className="hidden text-white/45 transition-colors hover:text-white xl:block">
              {t[page]}
            </a>
          ))}
        </nav>
        <div className="ms-auto flex items-center gap-2 sm:gap-3">
          {search("hidden w-64 md:block xl:w-80")}
          <div className="hidden items-center font-mono text-xs sm:flex">
            {locales.map((locale) => (
              <Link key={locale} href={switchTo(locale)} hrefLang={locale} aria-current={locale === lang ? "true" : undefined} className="px-1.5 py-1 text-white/45 hover:text-white aria-[current=true]:text-white">
                {names[locale]}
              </Link>
            ))}
          </div>
          <Link href={`/${lang}/panier`} aria-label={`${t.cart} (${count})`} className="relative grid size-11 place-items-center rounded-full border border-white/15 hover:border-white/40">
            <ShoppingBag className="size-[1.15rem]" />
            {count > 0 && (
              <span className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-accent px-1 text-[0.7rem] font-bold text-night">{count}</span>
            )}
          </Link>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? t.close : t.menu} className="grid size-11 place-items-center rounded-full border border-white/15 lg:hidden">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <div className="h-[calc(100dvh-4.25rem)] overflow-y-auto border-t border-white/[0.06] bg-night lg:hidden">
          <div className="wrap py-6">
            {search("mb-6 md:hidden")}
            <nav className="grid">
              <a href={websiteUrl(lang)} className="display border-b border-white/10 py-4 text-3xl">
                {t.home}
              </a>
              {links.map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} className="display border-b border-white/10 py-4 text-3xl">
                  {l.label}
                </Link>
              ))}
              {(["projects", "services", "about"] as const).map((page) => (
                <a key={page} href={websiteUrl(lang, page)} className="py-2 text-white/60">
                  {page === "about" ? t.site : t[page]}
                </a>
              ))}
            </nav>
            <div className="mt-6 flex gap-2">
              {locales.map((locale) => (
                <Link key={locale} href={switchTo(locale)} className={`btn btn-sm ${locale === lang ? "btn-accent" : "btn-line"}`}>
                  {names[locale]}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
