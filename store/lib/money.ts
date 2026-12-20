import type { TAX_TYPES } from "./db/schema";

export type TaxType = (typeof TAX_TYPES)[number];

export const TAX_RATE: Record<TaxType, number> = { TVA_19: 0.19, TVA_9: 0.09, EXEMPT: 0 };

/** Price before tax, in centimes, from a tax-included price. */
export function htFromTtc(ttcCents: number, tax: TaxType): number {
  return Math.round(ttcCents / (1 + TAX_RATE[tax]));
}

/** Tax-included price, in centimes, from a price before tax. */
export function ttcFromHt(htCents: number, tax: TaxType): number {
  return htCents + Math.round(htCents * TAX_RATE[tax]);
}

/** An amount in dinars as Algeria writes it in French (fr-DZ), without the currency: "1 250 000,50". */
export function dinarsInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return new Intl.NumberFormat("fr-DZ", { minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2 }).format(cents / 100 || 0); // never "-0"
}

export function formatDZD(cents: number, locale: "fr" | "ar" | "en" = "fr"): string {
  const number = dinarsInput(cents);
  if (locale === "ar") return `${number} دج`;
  if (locale === "en") return `${number} DZD`;
  return `${number} DA`;
}

/** For a spreadsheet in French: a decimal comma and no grouping, so it stays a number. */
export const csvAmount = (cents: number) => (cents / 100 || 0).toFixed(2).replace(".", ",");

/**
 * Reads an amount the way people type it here: "12 500", "12.500", "12500,50", "1 250 000 DA".
 * Returns centimes, or null when it is not an amount.
 */
export function parseDZD(input: string): number | null {
  let value = input.replace(/\s|\u00a0|\u202f/g, "").replace(/(da|dzd|دج)$/i, "");
  if (!value) return null;
  if (value.includes(",") && value.includes(".")) {
    // The last separator is the decimal one; the other groups thousands.
    const decimal = value.lastIndexOf(",") > value.lastIndexOf(".") ? "," : ".";
    value = value.split(decimal === "," ? "." : ",").join("").replace(",", ".");
  } else if (/^\d{1,3}([.,]\d{3})+$/.test(value)) {
    value = value.replace(/[.,]/g, "");
  } else {
    value = value.replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return null;
  return Math.round(Number(value) * 100);
}
