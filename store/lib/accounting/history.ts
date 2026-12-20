// The company's history and the review notes on its accounts. Both are kept in the database
// (setting "history"), never in the code.
import { ASSETS, LIABILITIES, RESULTS, sum, type YearValues } from "./social";

export const LEVELS = [
  ["urgent", "Urgent", "red"],
  ["fix", "À régulariser", "orange"],
  ["info", "Présentation et historique", "gray"],
] as const;

export type Note = {
  level: (typeof LEVELS)[number][0];
  years: number[];
  title: string;
  finding: string;
  action?: string;
  basis?: string;
  due?: string;
};
export type History = { intro?: string; milestones: { date: string; text: string }[]; notes: Note[] };

/** The figures that tell a year apart, in centimes: charges and tax are counted positively. */
export function keyFigures(v: YearValues) {
  const cdr = (k: string) => v.cdr[k] ?? 0;
  const net = (k: string) => (v.actif[k]?.[0] ?? 0) - (v.actif[k]?.[1] ?? 0);
  const passif = (k: string) => v.passif[k] ?? 0;
  const turnover = sum(RESULTS, "turnover", cdr);
  const income = ["stockChange", "ownWork", "subsidies", "otherIncome", "reversals", "financialIncome", "extraIncome"].reduce((s, k) => s + cdr(k), 0);
  const beforeTax = sum(RESULTS, "ordinary", cdr) + sum(RESULTS, "extraResult", cdr);
  return {
    capital: passif("capital"),
    turnover,
    income,
    charges: turnover + income - beforeTax,
    tax: beforeTax - sum(RESULTS, "net", cdr),
    net: sum(RESULTS, "net", cdr),
    equity: sum(LIABILITIES, "equity", passif),
    cash: net("cash") + net("placements") - passif("treasury"),
    fixed: sum(ASSETS, "nonCurrent", net),
    total: sum(ASSETS, "assets", net),
  };
}
