// The tax and accounting rules, on a typical public services contract and a few edge cases (made-up amounts).
import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_TAX, type Movement, type Purchase, type Sale } from "../lib/accounting/facts";
import { deadlineFor, declarations, penaltyEstimate, stateOf } from "../lib/accounting/g50";
import { ledger } from "../lib/accounting/ledger";
import { balanceSheet, ibs, tcr, withIbs } from "../lib/accounting/statements";

const sale = (over: Partial<Sale> & { id: string; date: string; ht: number }): Sale => {
  const vat = Math.round(over.ht * 0.19);
  return {
    number: over.id, client: "C", publicClient: true, nature: "services", taxes: [{ rate: 0.19, baseCents: over.ht, taxCents: vat }],
    htCents: over.ht, vatCents: vat, stampCents: 0, netCents: over.ht + vat, cancelled: false, orderId: `o-${over.id}`, ...over,
  };
};
const move = (over: Partial<Movement> & { amountCents: number; date: string }): Movement => ({ id: "m", direction: "in", category: "service", method: "bank", orderId: null, purchaseId: null, note: "", ...over });
const buy = (over: Partial<Purchase> & { id: string; date: string; htCents: number; account: string }): Purchase => ({
  number: over.id, supplier: "F", label: "Achat", vatCents: Math.round(over.htCents * 0.19), stampCents: 0, deductible: true, assetYears: 0, ...over,
});

const late = sale({ id: "2025-0001", date: "2025-11-30", ht: 100_000_000 });
const paid = move({ date: "2026-02-11", amountCents: 119_000_000, orderId: "o-2025-0001" });

test("a public services invoice collected in February 2026 is declared that month", () => {
  const months = declarations([late], [], [paid], { startMonth: "2025-01", openingCreditCents: 0, until: "2026-12-19" });
  const nov = months.find((m) => m.month === "2025-11")!;
  const feb = months.find((m) => m.month === "2026-02")!;
  assert.equal(nov.collectedCents, 0, "not due when invoiced");
  assert.equal(feb.collectedCents, 19_000_000);
  assert.deepEqual(feb.rows.map((r) => [r.code, r.baseCents]), [["E3B (autres)", 100_000_000]]);
  assert.equal(feb.deadline, "2026-03-22", "20 March 2026 is a Friday");
  assert.equal(stateOf(feb, undefined, "2026-12-19"), "late");
  assert.equal(penaltyEstimate(feb.dueCents, feb.deadline, "2026-12-19"), Math.round(19_000_000 * 0.35));
  assert.equal(deadlineFor("2026-12"), "2027-01-20");
});

test("partial receipts declare their share, ending on the exact total", () => {
  const s = sale({ id: "A", date: "2026-01-10", ht: 100_001 });
  const moves = [move({ date: "2026-02-01", amountCents: 33_333, orderId: "o-A" }), move({ date: "2026-03-01", amountCents: s.netCents - 33_333, orderId: "o-A" })];
  const months = declarations([s], [], moves, { startMonth: "2026-01", openingCreditCents: 0, until: "2026-04-01" });
  assert.equal(months.reduce((sum, m) => sum + m.collectedCents, 0), s.vatCents);
});

test("goods are due on delivery, or after a year under a public contract left unpaid", () => {
  const shop = sale({ id: "S", date: "2026-03-05", ht: 100_000, publicClient: false, nature: "goods" });
  const unpaid = sale({ id: "P", date: "2025-03-05", ht: 100_000, nature: "goods" });
  const months = declarations([shop, unpaid], [], [], { startMonth: "2025-01", openingCreditCents: 0, until: "2026-12-19" });
  assert.equal(months.find((m) => m.month === "2026-03")!.collectedCents, 19_000 * 2, "shop sale and the year-old public one");
});

test("deductible TVA: goods on the invoice, services when paid, not in cash above a million", () => {
  const goods = buy({ id: "G", date: "2026-01-05", htCents: 1_000_000, account: "607" });
  const service = buy({ id: "H", date: "2026-01-06", htCents: 2_000_000, account: "626" });
  const cash = buy({ id: "K", date: "2026-01-07", htCents: 100_000_000, account: "600" });
  const moves = [move({ direction: "out", date: "2026-03-09", amountCents: 2_380_000, purchaseId: "H" }), move({ direction: "out", method: "cash", date: "2026-01-07", amountCents: 119_000_000, purchaseId: "K" })];
  const months = declarations([], [goods, service, cash], moves, { startMonth: "2026-01", openingCreditCents: 0, until: "2026-04-01" });
  assert.deepEqual(months.map((m) => [m.goodsDeductibleCents, m.creditOutCents]).slice(0, 3), [[190_000, 190_000], [0, 190_000], [380_000, 570_000]]);
});

test("the statements balance and follow the facts", () => {
  const second = sale({ id: "FAC-4", date: "2026-10-31", ht: 50_000_000 });
  const laptop = buy({ id: "PC", date: "2026-01-15", htCents: 12_000_000, account: "218", assetYears: 4 });
  const hosting = buy({ id: "HO", date: "2026-02-01", htCents: 1_000_000, account: "626" });
  const moves = [paid, move({ date: "2026-12-02", amountCents: second.netCents, orderId: "o-FAC-4" }), move({ direction: "out", date: "2026-02-03", amountCents: 1_190_000, purchaseId: "HO" })];
  const manual = [{ date: "2025-01-01", label: "À-nouveaux", opening: true, lines: [{ account: "512", debitCents: 10_000_000, creditCents: 0 }, { account: "101", debitCents: 0, creditCents: 10_000_000 }] }];
  const filings = [{ kind: "g50" as const, period: "2026-02", filedOn: "2026-03-15", paidOn: "2026-03-15", collectedCents: 19_000_000, deductibleCents: 190_000, paidCents: 18_810_000, otherCents: 0 }];
  const raw = ledger({ sales: [late, second], purchases: [laptop, hosting], movements: moves, filings, manual, today: "2026-12-19" });
  for (const e of raw) assert.equal(e.lines.reduce((s, l) => s + l.debit - l.credit, 0), 0, `unbalanced: ${e.label}`);
  const entries = withIbs(raw, [2025, 2026], DEFAULT_TAX, [laptop, hosting], moves, "2026-12-19");

  const y2025 = tcr(entries, 2025);
  assert.equal(y2025.revenue, 100_000_000, "revenue on invoicing");
  assert.equal(ibs(entries, 2025, DEFAULT_TAX, [], moves).due, 26_000_000);
  const sheet = balanceSheet(entries, 2026, "2026-12-19");
  assert.ok(sheet.balanced, `actif ${sheet.actif.at(-1)!.net} ≠ passif ${sheet.passif.at(-1)!.cents}`);
  assert.equal(sheet.actif.find((a) => a.label === "Immobilisations corporelles")!.amort, 3_000_000, "a year of a 4-year laptop");
  assert.equal(ibs(entries, 2026, { ...DEFAULT_TAX, exemption: true, labelDate: "2023-05-01" }, [], moves).due, 0, "startup exemption");
});

test("a G50 payment is shared out: TVA, stamp duty, IBS instalment, IRG, then penalty; it is booked once", () => {
  const filing = { kind: "g50" as const, period: "2026-02", filedOn: "2026-12-20", paidOn: "2026-12-20", collectedCents: 19_000_000, deductibleCents: 25_000, stampCents: 1_200, ibsCents: 300_000, otherCents: 40_000, paidCents: 30_000_000 };
  const linked = move({ direction: "out", category: "tax", date: "2026-12-20", amountCents: 30_000_000, filingId: "f" });
  const entries = ledger({ sales: [], purchases: [], movements: [linked], filings: [filing], manual: [], today: "2026-12-31" });
  assert.equal(entries.length, 1);
  const net = Object.fromEntries(entries[0].lines.map((l) => [l.account, l.debit - l.credit]));
  assert.deepEqual(net, { "4457": 19_000_000, "4456": -25_000, "447": 1_200, "444": 300_000, "631": 40_000, "656": 30_000_000 - 18_975_000 - 1_200 - 300_000 - 40_000, "512": -30_000_000 });
});

test("an advance waits on 419 until the invoice; a replaced invoice counts once", () => {
  const old = sale({ id: "OLD", date: "2026-03-10", ht: 100_000, cancelled: true, orderId: "o" });
  const credit = sale({ id: "AV", date: "2026-03-11", ht: 100_000, creditOf: "OLD", orderId: "o" });
  const fresh = sale({ id: "NEW", date: "2026-03-11", ht: 100_000, orderId: "o" });
  const advance = move({ date: "2026-03-01", amountCents: fresh.netCents, orderId: "o" });
  const entries = ledger({ sales: [fresh, old, credit], purchases: [], movements: [advance], filings: [], manual: [], today: "2026-12-31" });
  const at = (account: string, to: string) => entries.filter((e) => e.date <= to).flatMap((e) => e.lines).filter((l) => l.account === account).reduce((s, l) => s + l.debit - l.credit, 0);
  assert.equal(at("419", "2026-03-05"), -fresh.netCents);
  assert.equal(at("419", "2026-12-31"), 0);
  assert.equal(at("411", "2026-12-31"), 0);
  assert.equal(at("706", "2026-12-31"), -100_000);
  assert.equal(at("4457", "2026-12-31"), -19_000);
  assert.ok(entries.some((e) => e.label === "Avance imputée NEW"));
  const months = declarations([fresh, old, credit], [], [advance], { startMonth: "2026-01", openingCreditCents: 0, until: "2026-12-31" });
  assert.equal(months.reduce((s, m) => s + m.collectedCents, 0), 19_000);
});

test("the filed years keep their figures and a later year adds up row by row", async () => {
  const { ASSETS, LIABILITIES, RESULTS, computeYear, sum, valuesOf } = await import("../lib/accounting/social");
  const { accountsWorkbook } = await import("../lib/accounting/social-xlsx");
  const line = (account: string, debit: number, credit = 0) => ({ account, debit, credit });
  const entries = [
    { date: "2026-01-01", label: "Ouverture", source: "manual" as const, lines: [line("512", 1_000_000), line("101", 0, 400_000), line("110", 0, 600_000)] },
    { date: "2026-03-01", label: "Vente", source: "sale" as const, lines: [line("411", 1_190_000), line("706", 0, 1_000_000), line("4457", 0, 190_000)] },
    { date: "2026-03-02", label: "Frais", source: "cash" as const, lines: [line("626", 100_000), line("512", 0, 100_000)] },
  ];
  const filed = { header: { fr: ["Société"], ar: ["شركة"] }, years: { "2025": { actif: { cash: [1_000_000, 0] as [number, number] }, passif: { capital: 400_000, retained: 600_000 }, cdr: {} } } };
  const now = computeYear(entries, 2026, "2026-12-31");
  const assets = sum(ASSETS, "assets", (k) => (now.actif[k]?.[0] ?? 0) - (now.actif[k]?.[1] ?? 0));
  assert.equal(assets, sum(LIABILITIES, "liabilities", (k) => now.passif[k] ?? 0), "balanced");
  assert.equal(assets, 2_090_000);
  assert.equal(sum(RESULTS, "net", (k) => now.cdr[k] ?? 0), 900_000);
  assert.equal(now.cdr.otherServices, -100_000, "internet is another service");
  assert.equal(valuesOf(entries, filed, 2025, "2026-12-31"), filed.years["2025"]);
  const book = accountsWorkbook({ year: 2026, asOf: "2026-12-31", now, before: filed.years["2025"], header: filed.header });
  assert.equal(book.subarray(0, 2).toString(), "PK");
});

test("a year's key figures, and the heading it was filed under (made-up amounts)", async () => {
  const { keyFigures } = await import("../lib/accounting/history");
  const { headingOf } = await import("../lib/accounting/social");
  const old = { fr: ["Ancien nom"], ar: ["الاسم السابق"] };
  const year = {
    actif: { tangible: [500_000, 100_000] as [number, number], cash: [300_000, 0] as [number, number] },
    passif: { capital: 100_000, retained: -50_000, result: 570_000, treasury: 20_000, taxes: 60_000 },
    cdr: { services: 1_000_000, otherIncome: 40_000, payroll: -300_000, rent: -110_000, tax: -60_000 },
    header: old,
  };
  assert.deepEqual(keyFigures(year), { capital: 100_000, turnover: 1_000_000, income: 40_000, charges: 410_000, tax: 60_000, net: 570_000, equity: 620_000, cash: 280_000, fixed: 400_000, total: 700_000 });
  const filed = { header: { fr: ["Nom"], ar: ["الاسم"] }, years: { "2022": year } };
  assert.equal(headingOf(filed, 2022), old);
  assert.equal(headingOf(filed, 2023), filed.header);
  assert.equal(headingOf(null, 2023), undefined);
});
