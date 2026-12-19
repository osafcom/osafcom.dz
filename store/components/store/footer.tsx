// The same footer as the static website (website/src/templates/partials/footer.html): texts and
// links from lib/chrome.json, styles from app/chrome.css.

import Link from "next/link";
import chrome from "@/lib/chrome.json";
import type { Locale } from "@/lib/i18n/config";
import { websiteUrl } from "@/lib/website";

export function Footer({ lang }: { lang: Locale }) {
  const t = chrome.text[lang];
  const company = chrome.company;

  return (
    <footer className="osf-footer no-print pb-20 md:pb-0">
      <div className="osf-wrap">
        <div className="osf-cols">
          <div className="osf-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" />
            <p>{company.tagline[lang]}</p>
            <div className="osf-rule" />
            <div className="osf-socials">
              {chrome.socials.map((s) => (
                <a key={s.name} href={s.href} target="_blank" rel="noopener noreferrer" aria-label={s.name}>
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" clipRule="evenodd" d={s.path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className="osf-h">{t.products}</p>
            <ul className="osf-list">
              {chrome.products.map((p) => (
                <li key={p.key}>
                  <a href={p.href ?? websiteUrl(lang, p.page)} {...(p.href ? { target: "_blank", rel: "noopener" } : {})}>
                    {p.name[lang]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="osf-h">{t.company}</p>
            <ul className="osf-list">
              {[...chrome.pages, "privacy", "terms"].map((page) => (
                <li key={page}>
                  <a href={websiteUrl(lang, page)}>{t[page as keyof typeof t]}</a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="osf-h">{t.shop}</p>
            <ul className="osf-list">
              {chrome.shop.map((s) => (
                <li key={s.key}>
                  <Link href={`/${lang}/${s.path}`}>{t[s.key as keyof typeof t]}</Link>
                </li>
              ))}
              <li>
                <Link href={`/${lang}/conditions`}>{t.saleTerms}</Link>
              </li>
            </ul>
          </div>
          <div className="osf-contact">
            <p className="osf-h">{t.contactTitle}</p>
            <strong>{company.name}</strong>
            <span>{company.legal[lang]}</span>
            <span>{company.address[lang]}</span>
            <a href={`mailto:${company.email}`}>{company.email}</a>
            <a href={`tel:${company.phone}`}>
              <bdi dir="ltr">{company.phoneDisplay}</bdi>
            </a>
          </div>
        </div>
        <dl className="osf-ids">
          {company.ids.map((id) => (
            <div key={id.value}>
              <dt>{id.label[lang]}</dt>
              <dd>
                <bdi>{id.value}</bdi>
              </dd>
            </div>
          ))}
        </dl>
        <div className="osf-bottom">
          <span>
            © {new Date().getFullYear()} {company.name} — {t.rights}
          </span>
          <div className="osf-pay">
            <p>{t.payments}</p>
            <span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/cib.svg" alt="CIB" />
            </span>
            <span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/edahabia.png" alt="Edahabia" />
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
