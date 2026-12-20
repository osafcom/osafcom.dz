// The business facts accounting and tax are computed from, reduced from database rows.
// Amounts are centimes; dates are YYYY-MM-DD.

export type Nature = "services" | "goods";

export type Sale = {
  id: string;
  number: string;
  date: string; // invoice date
  client: string;
  publicClient: boolean; // sold under public procurement
  nature: Nature;
  taxes: { rate: number; baseCents: number; taxCents: number }[];
  htCents: number;
  vatCents: number;
  stampCents: number;
  netCents: number;
  bookedOn?: string; // when the revenue is booked, if not on the invoice date
  creditOf?: string; // a credit note: the invoice it cancels
  cancelled: boolean;
  orderId: string | null;
};

export type Purchase = {
  id: string;
  number: string;
  date: string;
  supplier: string;
  account: string;
  label: string;
  htCents: number;
  vatCents: number;
  stampCents: number;
  deductible: boolean;
  assetYears: number;
  proof?: string; // invoice (default), deed, delivery_note, receipt, none
};

export type Movement = {
  id: string;
  date: string;
  direction: "in" | "out";
  category: string;
  method: string;
  amountCents: number;
  orderId: string | null;
  purchaseId: string | null;
  filingId?: string | null; // a tax payment recorded from its return
  note: string;
};

export type Filing = {
  kind: "g50" | "g4";
  period: string;
  filedOn: string | null;
  paidOn: string | null;
  collectedCents: number;
  deductibleCents: number;
  paidCents: number;
  stampCents?: number;
  ibsCents?: number; // IBS instalment
  otherCents: number; // IRG on salaries
};

export type ManualEntry = { date: string; label: string; opening: boolean; lines: { account: string; debitCents: number; creditCents: number }[] };

export type TaxSettings = {
  ibsRate: number; // 0.19, 0.23 or 0.26 (art. 150 CIDTA)
  labelDate: string; // startup label: IBS exempt for 4 years, +2 when renewed (art. 100, LF 2026)
  exemption: boolean; // the tax office's certificate of exemption is held
  renewed: boolean;
  exemptFrom?: number; // first and last exempt years, as on the certificate; +2 once renewed
  exemptTo?: number;
  startMonth: string; // first month declared here, YYYY-MM
  openingVatCreditCents: number; // TVA credit carried into that month
  adjustments: Record<string, { addCents: number; removeCents: number; deficitCents: number; note: string }>; // by year
};

export const DEFAULT_TAX: TaxSettings = { ibsRate: 0.26, labelDate: "", exemption: false, renewed: false, startMonth: "2025-01", openingVatCreditCents: 0, adjustments: {} };

/** Cash payments above this (TTC) lose the TVA deduction and the expense (art. 30 CTCA, art. 169 CIDTA). */
export const CASH_LIMIT_CENTS = 100_000_000;
export const IBS_MINIMUM_CENTS = 1_000_000; // 10 000 DA (art. 356-9 CIDTA)
export const VEHICLE_CAP_CENTS = 300_000_000; // depreciation base of a passenger car: 3 000 000 DA (art. 141 CIDTA)

export const monthOf = (day: string) => day.slice(0, 7);
export const addMonths = (month: string, count: number) => {
  const [y, m] = month.split("-").map(Number);
  const i = y * 12 + m - 1 + count;
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
};

export const cashAccount = (method: string) => (method === "cash" ? "53" : method === "ccp" || method === "baridimob" ? "515" : "512");

/** Supplier invoices settled partly in cash above the legal limit. */
export function cashBlocked(p: Purchase, payments: Movement[]): boolean {
  return p.htCents + p.vatCents + p.stampCents > CASH_LIMIT_CENTS && payments.some((m) => m.purchaseId === p.id && m.direction === "out" && m.method === "cash");
}

/** A passenger car gives no TVA back (art. 41 CTCA); neither does anything without an invoice. */
export const vatRecoverable = (p: Purchase, payments: Movement[]) => p.deductible && (p.proof ?? "invoice") === "invoice" && p.account !== "2182" && !cashBlocked(p, payments);
export const justified = (p: Purchase) => ["invoice", "deed"].includes(p.proof ?? "invoice");

/** Whether the startup exemption covers a year. */
export function exemptYear(tax: TaxSettings, year: number): boolean {
  const from = tax.exemptFrom ?? (tax.labelDate ? Number(tax.labelDate.slice(0, 4)) : 0);
  if (!tax.exemption || !from) return false;
  return year >= from && year <= (tax.exemptTo ?? from + 3) + (tax.renewed ? 2 : 0);
}
