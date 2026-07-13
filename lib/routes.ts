import { defaultLocale, locales, type Locale } from "@/lib/dictionary";

/** URL for the home page in a given locale: "/" for the default locale, "/en" otherwise. */
export function homeHref(lang: Locale): string {
  return lang === defaultLocale ? "/" : `/${lang}`;
}

/** URL for a subpage in a given locale, e.g. pageHref("en", "about") -> "/en/about". */
export function pageHref(lang: Locale, slug: string): string {
  const cleanSlug = slug.replace(/^\/+/, "");
  return lang === defaultLocale ? `/${cleanSlug}` : `/${lang}/${cleanSlug}`;
}

/** Strips a leading locale segment from a pathname, e.g. "/en/about" -> "/about". */
function stripLocale(pathname: string): string {
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] && (locales as readonly string[]).includes(segments[0])) {
    const rest = segments.slice(1).join("/");
    return rest ? `/${rest}` : "/";
  }
  return pathname || "/";
}

/** URL for switching to targetLang while staying on the same page. */
export function switchLocaleHref(currentPathname: string, targetLang: Locale): string {
  const rest = stripLocale(currentPathname);
  if (rest === "/") return homeHref(targetLang);
  return targetLang === defaultLocale ? rest : `/${targetLang}${rest}`;
}

export const SITE_URL = "https://v2.osafcom.dz";

/** hreflang alternates for a page slug ("" = home), for Metadata.alternates. */
export function langAlternates(slug = "") {
  const languages = Object.fromEntries(
    locales.map((l) => [l, `${SITE_URL}${slug ? pageHref(l, slug) : homeHref(l)}`]),
  );
  return { languages: { ...languages, "x-default": `${SITE_URL}${slug ? pageHref(defaultLocale, slug) : "/"}` } };
}
