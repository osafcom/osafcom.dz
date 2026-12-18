// Pure helpers shared by server and client components.
import type { Locale } from "./i18n/config";

export const imageUrl = (name: string) => (/^https?:\/\//.test(name) ? name : `/media/${name}`);

export type Availability = "in" | "low" | "out" | "order";

/** stock null means the item is not tracked: it is sold on order. */
export function availability(stock: number | null): Availability {
  if (stock === null) return "order";
  if (stock <= 0) return "out";
  return stock <= 3 ? "low" : "in";
}

export function categoryName(c: { nameFr: string; nameAr: string; nameEn: string }, locale: Locale): string {
  return (locale === "ar" ? c.nameAr : locale === "en" ? c.nameEn : c.nameFr) || c.nameFr;
}

type Translated = {
  summaryFr: string;
  summaryAr: string;
  summaryEn: string;
  descriptionFr: string;
  descriptionAr: string;
  descriptionEn: string;
};

export function productText(p: Translated, locale: Locale, field: "summary" | "description"): string {
  const suffix = locale === "ar" ? "Ar" : locale === "en" ? "En" : "Fr";
  return p[`${field}${suffix}`] || p[`${field}Fr`];
}

export function discountPercent(priceCents: number, compareAtCents: number | null): number | null {
  if (!compareAtCents || compareAtCents <= priceCents) return null;
  return Math.round((1 - priceCents / compareAtCents) * 100);
}

export function toCartProduct(p: { id: string; slug: string; name: string; priceCents: number; images: string[]; stock: number | null }) {
  return { id: p.id, slug: p.slug, name: p.name, priceCents: p.priceCents, image: p.images[0] ?? "", stock: p.stock };
}
