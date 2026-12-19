import type { Line, TaxLine, Totals } from "./types";

/**
 * Droit de timbre on a cash payment (Code du timbre, art. 100, as amended by the 2025 finance law):
 * nothing up to 300 DA; then per 100 DA started, 1 DA up to 30 000 DA, 1.5 DA up to 100 000 DA and
 * 2 DA above, at least 5 DA, with no ceiling. Returns centimes.
 */
export function stampDuty(ttcCents: number): number {
  const dinars = ttcCents / 100;
  if (dinars <= 300) return 0;
  const perHundred = dinars <= 30_000 ? 1 : dinars <= 100_000 ? 1.5 : 2;
  return Math.round(Math.max(5, Math.ceil(dinars / 100) * perHundred) * 100);
}

export function computeTotals(
  lines: Pick<Line, "quantity" | "unitHtCents" | "taxRate">[],
  options: { discountPercent?: number; vatExempt?: boolean; cashStamp?: boolean } = {},
): Totals {
  const discount = Math.min(100, Math.max(0, options.discountPercent ?? 0)) / 100;
  const gross = new Map<number, number>(); // by tax rate
  for (const line of lines) {
    const rate = options.vatExempt ? 0 : line.taxRate;
    gross.set(rate, (gross.get(rate) ?? 0) + line.quantity * line.unitHtCents);
  }
  const taxes: TaxLine[] = [...gross]
    .sort(([a], [b]) => a - b)
    .map(([rate, amount]) => {
      const baseCents = amount - Math.round(amount * discount);
      return { rate, baseCents, taxCents: Math.round(baseCents * rate) };
    });
  const grossCents = [...gross.values()].reduce((a, b) => a + b, 0);
  const htCents = taxes.reduce((a, t) => a + t.baseCents, 0);
  const taxCents = taxes.reduce((a, t) => a + t.taxCents, 0);
  const ttcCents = htCents + taxCents;
  const stampCents = options.cashStamp ? stampDuty(ttcCents) : 0;
  return {
    grossCents,
    discountCents: grossCents - htCents,
    htCents,
    taxes: taxes.filter((t) => t.rate > 0),
    taxCents,
    ttcCents,
    stampCents,
    netCents: ttcCents + stampCents,
  };
}
