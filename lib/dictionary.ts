import type frDictionary from "@/messages/fr.json";

export const locales = ["fr", "en", "ar"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "fr";

export type Dictionary = typeof frDictionary;

const loaders: Record<Locale, () => Promise<Dictionary>> = {
  fr: () => import("@/messages/fr.json").then((m) => m.default),
  en: () => import("@/messages/en.json").then((m) => m.default as Dictionary),
  ar: () => import("@/messages/ar.json").then((m) => m.default as Dictionary),
};

export function isLocale(value: string): value is Locale {
  return (locales as readonly string[]).includes(value);
}

/** Narrows a raw route param to Locale. Safe to default here: the root layout
 * already calls notFound() for anything invalid before pages render. */
export function getValidLocale(value: string): Locale {
  return isLocale(value) ? value : defaultLocale;
}

export async function getDictionary(locale: string): Promise<Dictionary> {
  const validLocale = isLocale(locale) ? locale : defaultLocale;
  return loaders[validLocale]();
}
