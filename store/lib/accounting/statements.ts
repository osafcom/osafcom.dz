// The financial statements in the SCF presentation: compte de résultats par nature (TCR), bilan actif
// and passif, and the IBS computation that goes with the annual return.
import { isAssetAccount } from "./chart";
import { assetCost, depreciation } from "./ledger";
import { cashBlocked, exemptYear, justified, VEHICLE_CAP_CENTS, IBS_MINIMUM_CENTS, type Movement, type Purchase, type TaxSettings } from "./facts";
import type { Entry } from "./ledger";

type Balances = Map<string, number>; // debit minus credit

export function balances(entries: Entry[], from: string, to: string): Balances {
  const out: Balances = new Map();
  for (const e of entries) {
    if (e.date < from || e.date > to) continue;
    for (const l of e.lines) out.set(l.account, (out.get(l.account) ?? 0) + l.debit - l.credit);
  }
  return out;
}

const sumWhere = (b: Balances, test: (account: string) => boolean) => [...b].filter(([a]) => test(a)).reduce((sum, [, v]) => sum + v, 0);
const starts = (...prefixes: string[]) => (a: string) => prefixes.some((p) => a.startsWith(p));

export type TcrLine = { code: string; label: string; cents: number; total?: boolean };

export function tcr(entries: Entry[], year: number): { lines: TcrLine[]; result: number; beforeTax: number; revenue: number } {
  const b = balances(entries, `${year}-01-01`, `${year}-12-31`);
  const produit = (...p: string[]) => -sumWhere(b, starts(...p));
  const charge = (...p: string[]) => sumWhere(b, starts(...p));
  const revenue = produit("70");
  const production = revenue + produit("72", "73", "74");
  const consumption = charge("60") + charge("61", "62");
  const added = production - consumption;
  const ebe = added - charge("63") - charge("64");
  const operating = ebe + produit("75") - charge("65") - charge("68") + produit("78");
  const financial = produit("76") - charge("66");
  const beforeTax = operating + financial;
  const taxes = charge("695", "698", "692", "693");
  const ordinary = beforeTax - taxes;
  const extra = produit("77") - charge("67");
  const result = ordinary + extra;
  const lines: TcrLine[] = [
    { code: "70", label: "Ventes et produits annexes (chiffre d’affaires)", cents: revenue },
    { code: "72", label: "Variation des stocks de produits finis et en cours", cents: produit("72") },
    { code: "73", label: "Production immobilisée", cents: produit("73") },
    { code: "74", label: "Subventions d’exploitation", cents: produit("74") },
    { code: "I", label: "Production de l’exercice", cents: production, total: true },
    { code: "60", label: "Achats consommés", cents: -charge("60") },
    { code: "61-62", label: "Services extérieurs et autres consommations", cents: -charge("61", "62") },
    { code: "II", label: "Consommation de l’exercice", cents: -consumption, total: true },
    { code: "III", label: "Valeur ajoutée d’exploitation (I - II)", cents: added, total: true },
    { code: "63", label: "Charges de personnel", cents: -charge("63") },
    { code: "64", label: "Impôts, taxes et versements assimilés", cents: -charge("64") },
    { code: "IV", label: "Excédent brut d’exploitation", cents: ebe, total: true },
    { code: "75", label: "Autres produits opérationnels", cents: produit("75") },
    { code: "65", label: "Autres charges opérationnelles", cents: -charge("65") },
    { code: "68", label: "Dotations aux amortissements, provisions et pertes de valeur", cents: -charge("68") },
    { code: "78", label: "Reprises sur pertes de valeur et provisions", cents: produit("78") },
    { code: "V", label: "Résultat opérationnel", cents: operating, total: true },
    { code: "76", label: "Produits financiers", cents: produit("76") },
    { code: "66", label: "Charges financières", cents: -charge("66") },
    { code: "VI", label: "Résultat financier", cents: financial, total: true },
    { code: "VII", label: "Résultat ordinaire avant impôts (V + VI)", cents: beforeTax, total: true },
    { code: "695", label: "Impôts exigibles et différés sur résultats ordinaires", cents: -taxes },
    { code: "VIII", label: "Résultat net des activités ordinaires", cents: ordinary, total: true },
    { code: "77-67", label: "Éléments extraordinaires", cents: extra },
    { code: "X", label: "Résultat net de l’exercice", cents: result, total: true },
  ];
  return { lines, result, beforeTax, revenue };
}

export type AssetLine = { label: string; gross: number; amort: number; net: number; total?: boolean };
export type LiabilityLine = { label: string; cents: number; total?: boolean };

/** The balance sheet at the end of `year` (or at `today` for the current one). */
export function balanceSheet(entries: Entry[], year: number, today: string) {
  const end = `${year}-12-31` < today ? `${year}-12-31` : today;
  const all = balances(entries, "0000-00-00", end);
  const before = balances(entries, "0000-00-00", `${year - 1}-12-31`);
  const current = balances(entries, `${year}-01-01`, end);
  const resultOf = (b: Balances) => -sumWhere(b, starts("6", "7"));
  const debit = (test: (a: string) => boolean) => [...all].filter(([a, v]) => test(a) && v > 0).reduce((s, [, v]) => s + v, 0);
  const credit = (test: (a: string) => boolean) => -[...all].filter(([a, v]) => test(a) && v < 0).reduce((s, [, v]) => s + v, 0);

  const asset = (label: string, gross: number, amort = 0): AssetLine => ({ label, gross, amort, net: gross - amort });
  const fixed = [
    asset("Immobilisations incorporelles", sumWhere(all, starts("20")), -sumWhere(all, starts("280", "290"))),
    asset("Immobilisations corporelles", sumWhere(all, starts("21", "22", "23")), -sumWhere(all, starts("281", "291", "293"))),
    asset("Immobilisations financières et impôts différés actif", sumWhere(all, starts("26", "27", "133"))),
  ];
  const currentAssets = [
    asset("Stocks et en-cours", sumWhere(all, starts("3"))),
    asset("Clients", debit(starts("41"))),
    asset("Autres débiteurs (avances, personnel, associés)", debit(starts("40", "42", "43", "45", "46", "47", "48"))),
    asset("Impôts et assimilés (TVA déductible, acomptes)", debit(starts("44"))),
    asset("Disponibilités (banque, CCP, caisse)", debit(starts("5"))),
  ];
  const sumAssets = (label: string, rows: AssetLine[]): AssetLine => ({ label, total: true, gross: rows.reduce((s, r) => s + r.gross, 0), amort: rows.reduce((s, r) => s + r.amort, 0), net: rows.reduce((s, r) => s + r.net, 0) });
  const actif = [...fixed, sumAssets("Total actif non courant", fixed), ...currentAssets, sumAssets("Total actif courant", currentAssets), sumAssets("TOTAL ACTIF", [...fixed, ...currentAssets])];

  const line = (label: string, cents: number, total = false): LiabilityLine => ({ label, cents, total });
  const equity = [
    line("Capital émis", -sumWhere(all, starts("101"))),
    line("Primes et réserves", -sumWhere(all, starts("104", "105", "106"))),
    line("Report à nouveau (résultats antérieurs inclus)", -sumWhere(all, starts("11")) + resultOf(before)),
    line("Résultat net de l’exercice", resultOf(current)),
  ];
  const long = [line("Emprunts et dettes financières", -sumWhere(all, starts("16", "17"))), line("Provisions et impôts différés passif", -sumWhere(all, starts("134", "15")))];
  const short = [
    line("Fournisseurs et comptes rattachés", credit(starts("40"))),
    line("Impôts (TVA, IBS, IRG, timbre)", credit(starts("44"))),
    line("Autres dettes (avances clients, personnel, associés)", credit(starts("41", "42", "43", "45", "46", "47", "48"))),
    line("Trésorerie passif", credit(starts("5"))),
  ];
  const total = (label: string, rows: LiabilityLine[]) => line(label, rows.reduce((s, r) => s + r.cents, 0), true);
  const passif = [
    ...equity, total("Total capitaux propres", equity),
    ...long, total("Total passifs non courants", long),
    ...short, total("Total passifs courants", short),
    total("TOTAL PASSIF", [...equity, ...long, ...short]),
  ];
  return { actif, passif, end, balanced: actif.at(-1)!.net === passif.at(-1)!.cents };
}

/** The IBS of a year, from the accounting result before tax. */
export function ibs(entries: Entry[], year: number, tax: TaxSettings, purchases: Purchase[], movements: Movement[]) {
  const { beforeTax } = tcr(entries.filter((e) => !e.label.startsWith("Charge IBS")), year);
  // Not deductible: expenses paid in cash above the limit or without an invoice or deed; the
  // depreciation of such assets; and a passenger car's depreciation above the ceiling.
  const refused = purchases.filter((p) => p.date.startsWith(String(year)) && !isAssetAccount(p.account) && (!justified(p) || cashBlocked(p, movements)));
  let blockedCents = refused.reduce((s, p) => s + p.htCents + p.vatCents + p.stampCents, 0);
  for (const p of purchases.filter((x) => x.assetYears > 0 && isAssetAccount(x.account))) {
    const booked = depreciation(p, movements, `${year}-12-31`).find(([y]) => y === year)?.[1] ?? 0;
    const cost = assetCost(p, movements);
    if (!justified(p) || cashBlocked(p, movements)) blockedCents += booked;
    else if (p.account === "2182" && cost > VEHICLE_CAP_CENTS) blockedCents += Math.round((booked * (cost - VEHICLE_CAP_CENTS)) / cost);
  }
  const penalties = balances(entries, `${year}-01-01`, `${year}-12-31`).get("656") ?? 0;
  const manual = tax.adjustments[String(year)] ?? { addCents: 0, removeCents: 0, deficitCents: 0, note: "" };
  const addBack = blockedCents + penalties + manual.addCents;
  const taxable = Math.max(0, beforeTax + addBack - manual.removeCents - manual.deficitCents);
  const exempt = exemptYear(tax, year);
  const computed = Math.floor((taxable * tax.ibsRate) / 100) * 100;
  const due = exempt ? 0 : Math.max(computed, IBS_MINIMUM_CENTS);
  const instalment = Math.floor((due * 0.3) / 100) * 100;
  return { accounting: beforeTax, addBack, penalties, blockedCents, manual, taxable, rate: tax.ibsRate, computed, due, exempt, instalment };
}

/** The year-end IBS charge, so that the statements show the net result. */
export function withIbs(entries: Entry[], years: number[], tax: TaxSettings, purchases: Purchase[], movements: Movement[], today: string): Entry[] {
  let out = entries;
  for (const year of years) {
    const { due } = ibs(out, year, tax, purchases, movements);
    if (due) {
      const date = `${year}-12-31` < today ? `${year}-12-31` : today;
      out = [...out, { date, label: `Charge IBS ${year}`, source: "tax", lines: [{ account: "695", debit: due, credit: 0 }, { account: "444", debit: 0, credit: due }] }];
    }
  }
  return out;
}
