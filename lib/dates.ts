import type { Locale } from "@/lib/dictionary";

const DATE_LOCALES: Record<Locale, string> = { fr: "fr-FR", en: "en-US", ar: "ar-DZ" };

export function formatPostDate(date: string, lang: Locale) {
  return new Intl.DateTimeFormat(DATE_LOCALES[lang], {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(date));
}
