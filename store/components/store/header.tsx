"use client";

// The same header as the static website (website/src/templates/partials/header.html): same links
// (lib/chrome.json), same styles (app/chrome.css). Change one template, change the other.

import { ArrowUpRight, ChevronDown, Globe, Menu, Search, ShoppingBag, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import chrome from "@/lib/chrome.json";
import type { Locale } from "@/lib/i18n/config";
import { websiteUrl } from "@/lib/website";
import { useCart } from "./cart";

const LANGUAGES: Record<Locale, string> = { fr: "Français", en: "English", ar: "العربية" };
const SHOP_PATHS = ["boutique", "produit", "devis", "suivi", "panier", "commander", "merci"];

export function Header({ lang }: { lang: Locale }) {
  const t = chrome.text[lang];
  const pathname = usePathname();
  const { count } = useCart();
  const header = useRef<HTMLElement>(null);
  const close = () => header.current?.querySelectorAll("details[open]").forEach((d) => d.removeAttribute("open"));

  useEffect(close, [pathname]);
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) close();
    };
    const escape = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, []);

  const inShop = SHOP_PATHS.some((path) => pathname.startsWith(`/${lang}/${path}`));
  const switchTo = (locale: Locale) => pathname.replace(/^\/[a-z]{2}(?=\/|$)/, `/${locale}`);

  const products = chrome.products.map((p) => (
    <a key={p.key} className="osf-item" href={p.href ?? websiteUrl(lang, p.page)} {...(p.href ? { target: "_blank", rel: "noopener" } : {})}>
      <strong>
        {p.name[lang]}
        {p.href && <ArrowUpRight className="rtl:-scale-x-100" aria-label={t.external} />}
      </strong>
      <small>{p.desc[lang]}</small>
    </a>
  ));
  const shop = chrome.shop.map((s) => (
    <Link key={s.key} className="osf-item" href={`/${lang}/${s.path}`} aria-current={pathname.startsWith(`/${lang}/${s.path}`) ? "page" : undefined}>
      <strong>{t[s.key as keyof typeof t]}</strong>
      <small>{t[`${s.key}Desc` as keyof typeof t]}</small>
    </Link>
  ));
  const pages = (className: string) =>
    chrome.pages.map((page) => (
      <a key={page} className={className} href={websiteUrl(lang, page)}>
        {t[page as keyof typeof t]}
      </a>
    ));
  const quote = (
    <Link className="osf-cta" href={`/${lang}/devis`}>
      {t.quote}
    </Link>
  );

  return (
    <header ref={header} className="osf-header no-print" onClick={(e) => (e.target as HTMLElement).closest("a") && close()}>
      <div className="osf-wrap osf-bar">
        <a className="osf-logo" href={websiteUrl(lang)} aria-label="OSAFCOM">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" />
        </a>

        <nav className="osf-nav" aria-label={t.nav}>
          <details className="osf-drop" name="osf">
            <summary className="osf-link">
              {t.products}
              <ChevronDown />
            </summary>
            <div className="osf-panel">{products}</div>
          </details>
          <details className="osf-drop" name="osf">
            <summary className="osf-link" data-current={inShop}>
              {t.shop}
              <ChevronDown />
            </summary>
            <div className="osf-panel">{shop}</div>
          </details>
          {pages("osf-link")}
        </nav>

        <div className="osf-tools">
          <details className="osf-search" name="osf" onToggle={(e) => e.currentTarget.open && e.currentTarget.querySelector("input")?.focus()}>
            <summary className="osf-icon" aria-label={t.search}>
              <Search />
            </summary>
            <div className="osf-search-panel">
              <div className="osf-wrap">
                <form className="osf-search-form" role="search" action={`/${lang}/boutique`}>
                  <input name="q" type="search" placeholder={t.searchPlaceholder} aria-label={t.search} />
                  <button type="submit">{t.search}</button>
                </form>
              </div>
            </div>
          </details>
          <details className="osf-drop" name="osf">
            <summary className="osf-icon" aria-label={t.language}>
              <Globe />
            </summary>
            <div className="osf-panel osf-panel--end">
              {(["fr", "en", "ar"] as const).map((locale) => (
                <Link key={locale} className="osf-item" href={switchTo(locale)} hrefLang={locale} lang={locale} aria-current={locale === lang ? "true" : undefined}>
                  <strong>{LANGUAGES[locale]}</strong>
                </Link>
              ))}
            </div>
          </details>
          <Link className="osf-icon" href={`/${lang}/panier`} aria-label={`${t.cart} (${count})`}>
            <ShoppingBag />
            {count > 0 && <span className="osf-badge">{count}</span>}
          </Link>
          {quote}
          <details className="osf-menu" name="osf">
            <summary className="osf-icon" aria-label={t.menu}>
              <Menu className="osf-open" />
              <X className="osf-close" />
            </summary>
            <div className="osf-menu-panel">
              <div className="osf-wrap">
                <p className="osf-group">{t.products}</p>
                {products}
                <p className="osf-group">{t.shop}</p>
                {shop}
                <p className="osf-group">{t.company}</p>
                {pages("osf-big")}
                {quote}
              </div>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}
