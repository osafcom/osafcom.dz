import Link from "next/link";
import { Logo } from "@/components/Logo";
import type { Dictionary, Locale } from "@/lib/dictionary";
import { homeHref, pageHref } from "@/lib/routes";

const PAYMENT_METHODS = [
  { name: "CIB", src: "/payments/cib.svg" },
  { name: "BaridiMob / Edahabia", src: "/payments/baridimob.png" },
];

const SOCIALS = [
  {
    name: "Facebook",
    href: "https://facebook.com/osafcom.dz",
    path: "M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z",
  },
  {
    name: "LinkedIn",
    href: "https://linkedin.com/osafcom.dz",
    path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 01-2.063-2.065 2.064 2.064 0 112.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z",
  },
  {
    name: "Instagram",
    href: "https://instagram.com/osafcom.dz",
    path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z",
  },
];

interface FooterProps {
  dict: Dictionary["footer"];
  lang: Locale;
}

export function Footer({ dict, lang }: FooterProps) {
  const sitemapLinks = [
    { label: dict.sitemap.home, href: homeHref(lang) },
    { label: dict.sitemap.about, href: pageHref(lang, "about") },
    { label: dict.sitemap.capital, href: "https://sys.capital", external: true },
    { label: dict.sitemap.boutech, href: pageHref(lang, "boutech") },
    { label: dict.sitemap.services, href: pageHref(lang, "services") },
    { label: dict.sitemap.blog, href: pageHref(lang, "blog") },
    { label: dict.sitemap.contact, href: pageHref(lang, "contact") },
    { label: dict.sitemap.privacy, href: pageHref(lang, "privacy") },
    { label: dict.sitemap.terms, href: pageHref(lang, "terms") },
  ] as { label: string; href: string; external?: boolean }[];

  const copyright = dict.copyright.replace("{year}", String(new Date().getFullYear()));

  return (
    <footer className="bg-ink border-t border-white/[0.04]">
      <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-12">
        <div className="py-12 sm:py-16 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          <div className="lg:col-span-3">
            <Logo inverted className="mb-4" />
            <p className="text-gray-600 text-sm leading-relaxed max-w-xs">{dict.tagline}</p>
            <div className="flex items-center gap-3 mt-6">
              {SOCIALS.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.06] flex items-center justify-center text-gray-500 hover:text-white hover:bg-white/[0.08] transition-all"
                  aria-label={social.name}
                >
                  <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24">
                    <path fillRule="evenodd" d={social.path} clipRule="evenodd" />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-2">
            <h4 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-4">
              {dict.sitemapHeading}
            </h4>
            <ul className="space-y-2.5">
              {sitemapLinks.map((link) =>
                link.external ? (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-gray-500 hover:text-white text-sm transition-colors"
                    >
                      {link.label} ↗
                    </a>
                  </li>
                ) : (
                  <li key={link.label}>
                    <Link href={link.href} className="text-gray-500 hover:text-white text-sm transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ),
              )}
            </ul>
          </div>

          <div className="lg:col-span-3">
            <h4 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-4">
              {dict.legalHeading}
            </h4>
            <div className="space-y-3 text-sm text-gray-500 leading-relaxed">
              <p>{dict.legalCompany}</p>
              <p className="text-gray-600">{dict.address}</p>
              <p>
                <a href="mailto:contact@osafcom.dz" className="hover:text-white transition-colors">
                  contact@osafcom.dz
                </a>
                <br />
                <a href="tel:+213550894348" className="hover:text-white transition-colors" dir="ltr">
                  +213 550 89 43 48
                </a>
              </p>
            </div>
          </div>

          <div className="lg:col-span-4">
            <h4 className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-4">
              {dict.registryHeading}
            </h4>
            <dl className="border-t border-white/[0.06]">
              {dict.registry.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-4 py-2 border-b border-white/[0.06]"
                >
                  <dt className="text-gray-600 text-xs uppercase tracking-wider">{row.label}</dt>
                  <dd className="text-gray-400 text-sm tabular-nums" dir="ltr">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <div className="border-t border-white/[0.04] py-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <span className="text-gray-600 text-xs font-semibold uppercase tracking-wider">{dict.paymentsLabel}</span>
          <div className="flex items-center gap-3">
            {PAYMENT_METHODS.map((method) => (
              <div
                key={method.name}
                className="h-8 w-14 bg-white/[0.06] rounded-md flex items-center justify-center p-1.5"
                title={method.name}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- includes a local SVG */}
                <img src={method.src} alt={method.name} className="max-h-full max-w-full object-contain" />
              </div>
            ))}
          </div>
        </div>

        <div className="border-t border-white/[0.04] py-6 flex flex-col sm:flex-row justify-between items-center gap-4 text-center sm:text-start">
          <p className="text-gray-600 text-xs">{copyright}</p>
          <div className="w-6 h-[2px] rounded-full bg-brand-gradient flex-shrink-0" />
        </div>
      </div>
    </footer>
  );
}
