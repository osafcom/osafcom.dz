import { Mail, MapPin, Phone } from "lucide-react";
import Link from "next/link";
import type { Dictionary, Locale } from "@/lib/i18n";
import type { StoreSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";

export function Footer({ lang, t, store }: { lang: Locale; t: Dictionary; store: StoreSettings }) {
  const column = (title: string, links: { href: string; label: string }[]) => (
    <div>
      <p className="label mb-4 text-white/45">{title}</p>
      <ul className="grid gap-2.5 text-sm text-white/75">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="hover:text-white">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <footer className="no-print border-t border-white/[0.08] pb-24 md:pb-10">
      <div className="wrap grid gap-10 pt-14 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" className="h-6 w-auto" />
          <p className="mt-4 max-w-xs text-sm text-white/60">{t.footer.tagline}</p>
          <div className="mt-6 h-1 w-24 rounded-full bg-brand" />
        </div>
        {column(t.footer.help, [
          { href: `/${lang}/boutique`, label: t.nav.shop },
          { href: `/${lang}/devis`, label: t.nav.quote },
          { href: `/${lang}/suivi`, label: t.nav.track },
          { href: `/${lang}/conditions`, label: t.footer.terms },
        ])}
        {column(t.footer.company, [
          { href: "https://osafcom.dz", label: t.nav.site },
          { href: `https://osafcom.dz${lang === "fr" ? "" : `/${lang}`}/services`, label: t.footer.services },
          { href: "https://sys.capital", label: t.footer.software },
        ])}
        <div>
          <p className="label mb-4 text-white/45">{t.footer.contact}</p>
          <ul className="grid gap-3 text-sm text-white/75">
            <li className="flex gap-2.5">
              <Phone className="mt-0.5 size-4 shrink-0 text-accent" />
              <a href={`tel:${store.phone}`} dir="ltr" className="hover:text-white">
                {displayPhone(store.phone)}
              </a>
            </li>
            <li className="flex gap-2.5">
              <Mail className="mt-0.5 size-4 shrink-0 text-accent" />
              <a href={`mailto:${store.email}`} className="hover:text-white">
                {store.email}
              </a>
            </li>
            <li className="flex gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
              {lang === "ar" ? store.addressAr : store.addressFr}
            </li>
          </ul>
        </div>
      </div>
      <p className="wrap mt-12 text-xs text-white/35">
        © {new Date().getFullYear()} {store.legalName}
        {store.rc && ` · RC ${store.rc}`}
        {store.nif && ` · NIF ${store.nif}`}
      </p>
    </footer>
  );
}
