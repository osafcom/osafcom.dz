import ar from "./ar";
import en from "./en";
import fr, { type Dictionary } from "./fr";
import { defaultLocale, isLocale, locales, type Locale } from "./config";

const dictionaries: Record<Locale, Dictionary> = { fr, ar, en };
// The pages pass the URL segment straight in: anything unknown gets French until the layout answers 404.
export const getDictionary = (locale: Locale): Dictionary => dictionaries[isLocale(locale) ? locale : defaultLocale];

export const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key) => String(values[key] ?? ""));

/** Picks the text for a locale, falling back to French, then English, then Arabic. */
export function localized(locale: Locale, text: { fr: string; ar: string; en: string }): string {
  return text[locale] || text.fr || text.en || text.ar;
}

export { defaultLocale, isLocale, locales };
export type { Dictionary, Locale };
