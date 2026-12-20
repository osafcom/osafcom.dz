// Double-entry bookkeeping derived from the business facts, so the statements follow every
// correction made at the source. Each entry balances.
import { isAssetAccount } from "./chart";
import { cashAccount, vatRecoverable, type Filing, type ManualEntry, type Movement, type Purchase, type Sale } from "./facts";
import { dueDates } from "./g50";

export type Posting = { account: string; debit: number; credit: number };
export type Entry = { date: string; label: string; source: "sale" | "receipt" | "purchase" | "payment" | "cash" | "depreciation" | "tax" | "manual"; lines: Posting[] };

/** A positive amount is a debit, a negative one a credit. */
const post = (account: string, amount: number): Posting => ({ account, debit: Math.max(0, amount), credit: Math.max(0, -amount) });
const entry = (date: string, source: Entry["source"], label: string, parts: [string, number][]): Entry => ({
  date,
  source,
  label,
  lines: parts.filter(([, amount]) => amount !== 0).map(([account, amount]) => post(account, amount)),
});

export const revenueAccount = (sale: Sale) => (sale.nature === "goods" ? "700" : "706");

const CASH_OUT: Record<string, string> = { salary: "631", hosting: "626", marketing: "623", delivery: "624", purchase: "607", service: "604", tax: "645", sale: "658", refund: "658", other: "658" };
const CASH_IN: Record<string, string> = { sale: "700", service: "706", other: "758", refund: "758" };

/** What an asset costs: its TVA is part of it when it cannot be recovered. */
export const assetCost = (p: Purchase, movements: Movement[]) => p.htCents + (vatRecoverable(p, movements) ? 0 : p.vatCents);

/** Straight-line depreciation by month in service, year by year up to today. */
export function depreciation(p: Purchase, movements: Movement[], today: string): [year: number, cents: number][] {
  const cost = assetCost(p, movements);
  const months = p.assetYears * 12;
  const [py, pm] = p.date.split("-").map(Number);
  const year = Number(today.slice(0, 4));
  const out: [number, number][] = [];
  let booked = 0;
  for (let y = py; y <= year && months; y++) {
    const endMonth = y === year ? Number(today.slice(5, 7)) : 12;
    const total = Math.round((cost * Math.max(0, Math.min(months, (y - py) * 12 + endMonth - pm + 1))) / months);
    if (total !== booked) out.push([y, total - booked]);
    booked = total;
  }
  return out;
}

export function ledger(facts: { sales: Sale[]; purchases: Purchase[]; movements: Movement[]; filings: Filing[]; manual: ManualEntry[]; today: string }): Entry[] {
  const { sales, purchases, movements, filings, manual, today } = facts;
  const out: Entry[] = [];
  // The live invoice of each order (a cancelled one sorts first, so its replacement wins).
  const byOrder = new Map([...sales].sort((a, b) => Number(b.cancelled) - Number(a.cancelled)).filter((s) => s.orderId && !s.creditOf).map((s) => [s.orderId!, s]));
  const onReceipt = (s: Sale) => s.nature === "services" || s.publicClient;

  for (const s of sales) {
    const sign = s.creditOf ? -1 : 1;
    out.push(
      entry(s.bookedOn ?? s.date, "sale", `${s.creditOf ? "Avoir" : "Facture"} ${s.number} · ${s.client}`, [
        ["411", sign * s.netCents],
        [revenueAccount(s), -sign * s.htCents],
        [onReceipt(s) ? "4458" : "4457", -sign * s.vatCents],
        ["447", -sign * s.stampCents],
      ]),
    );
  }

  // TVA moves from "à régulariser" to "collectée" as it becomes due.
  const taken = new Map<string, number>();
  for (const due of dueDates(sales, movements, today).sort((a, b) => a.month.localeCompare(b.month))) {
    if (!onReceipt(due.sale)) continue;
    const before = taken.get(due.sale.id) ?? 0;
    taken.set(due.sale.id, before + due.share);
    const vat = Math.round(due.sale.vatCents * (before + due.share)) - Math.round(due.sale.vatCents * before);
    out.push(entry(`${due.month}-28`, "receipt", `TVA exigible ${due.sale.number}`, [["4458", vat], ["4457", -vat]]));
  }

  const paidPurchases = new Map(purchases.map((p) => [p.id, p]));
  for (const p of purchases) {
    const recoverable = vatRecoverable(p, movements) ? p.vatCents : 0;
    const supplier = isAssetAccount(p.account) ? "404" : "401";
    out.push(
      entry(p.date, "purchase", `Achat ${p.number || "—"} · ${p.supplier || p.label}`, [
        [p.account, p.htCents + p.vatCents - recoverable],
        ["4456", recoverable],
        ["645", p.stampCents],
        [supplier, -(p.htCents + p.vatCents + p.stampCents)],
      ]),
    );
  }

  for (const m of movements) {
    if (m.filingId) continue; // posted with its return below
    const cash = cashAccount(m.method);
    const signed = m.direction === "in" ? m.amountCents : -m.amountCents;
    const bought = m.purchaseId ? paidPurchases.get(m.purchaseId) : undefined;
    if (bought) {
      out.push(entry(m.date, "payment", `Règlement ${bought.supplier || bought.label}`, [[cash, signed], [isAssetAccount(bought.account) ? "404" : "401", -signed]]));
    } else if (m.orderId) {
      const sale = byOrder.get(m.orderId);
      const booked = sale && (sale.bookedOn ?? sale.date);
      const early = !booked || m.date < booked;
      out.push(entry(m.date, "receipt", early ? "Avance client" : `Encaissement ${sale.number}`, [[cash, signed], [early ? "419" : "411", -signed]]));
      // An advance is set against the invoice once it is issued.
      if (sale && early) out.push(entry(booked!, "receipt", `Avance imputée ${sale.number}`, [["419", signed], ["411", -signed]]));
    } else {
      const other = m.direction === "in" ? (CASH_IN[m.category] ?? "758") : (CASH_OUT[m.category] ?? "658");
      out.push(entry(m.date, "cash", m.note || "Écriture de trésorerie", [[cash, signed], [other, -signed]]));
    }
  }

  for (const p of purchases.filter((x) => x.assetYears > 0 && isAssetAccount(x.account))) {
    for (const [y, amount] of depreciation(p, movements, today))
      out.push(entry(`${y}-12-31` < today ? `${y}-12-31` : today, "depreciation", `Amortissement ${p.label}`, [["681", amount], [p.account.startsWith("20") ? "280" : "281", -amount]]));
  }

  // A return clears the TVA it declares, then whatever was paid goes to TVA, stamp duty, the IBS
  // instalment and the salaries' IRG in turn; anything beyond them is a penalty.
  for (const f of filings) {
    const date = f.paidOn ?? f.filedOn;
    if (!date) continue;
    let left = f.paidOn ? f.paidCents : 0;
    if (f.kind === "g4") {
      out.push(entry(date, "tax", `IBS ${f.period}`, [["444", left], ["512", -left]]));
      continue;
    }
    const used = Math.min(f.deductibleCents, f.collectedCents);
    const bank = left;
    const take = (due: number) => {
      const amount = Math.min(due, left);
      left -= amount;
      return amount;
    };
    const vat = take(f.collectedCents - used);
    const stamp = take(f.stampCents ?? 0);
    const instalment = take(f.ibsCents ?? 0);
    const salaries = take(f.otherCents);
    out.push(
      entry(date, "tax", `G50 ${f.period}`, [
        ["4457", used + vat],
        ["4456", -used],
        ["447", stamp],
        ["444", instalment],
        ["631", salaries],
        ["656", left],
        ["512", -bank],
      ]),
    );
  }

  for (const m of manual) out.push({ date: m.date, label: m.label, source: "manual", lines: m.lines.map((l) => ({ account: l.account, debit: l.debitCents, credit: l.creditCents })) });

  return out.filter((e) => e.lines.length).sort((a, b) => a.date.localeCompare(b.date));
}
