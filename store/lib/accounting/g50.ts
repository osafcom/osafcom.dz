// The monthly G50 (série G n°50). TVA becomes due:
//  - services: when the money is received (art. 14 f CTCA);
//  - goods under a public contract: when received, or one year after delivery if unpaid (art. 14 a);
//  - other goods: on delivery (art. 14 a).
// Deductible TVA is taken in the month it became due to the supplier (art. 30): goods and assets on the
// invoice date, services as they are paid.
import { isAssetAccount, isGoodsAccount } from "./chart";
import { addMonths, cashBlocked, monthOf, type Filing, type Movement, type Purchase, type Sale } from "./facts";

export type VatRow = { code: string; label: string; rate: number; baseCents: number; taxCents: number };
export type Line = { saleId: string; number: string; client: string; date: string; baseCents: number; taxCents: number; why: string };

export type MonthDeclaration = {
  month: string;
  rows: VatRow[];
  exemptCents: number;
  lines: Line[]; // what makes up the month, invoice by invoice
  collectedCents: number; // E3B96, total due
  creditInCents: number; // E3B90
  goodsDeductibleCents: number; // E3B91
  assetDeductibleCents: number; // E3B92
  dueCents: number; // E3B120
  creditOutCents: number; // E3B130
  stampCents: number; // droit de timbre on cash receipts
  deadline: string;
};

/** G50 rows: where a sale goes, from the official form. */
const ROW: Record<string, [code: string, label: string]> = {
  "goods-9": ["E3B1", "Biens visés par l’article 23 du CTCA (9 %)"],
  "services-9": ["E3B2", "Prestations de services visées par l’article 23 du CTCA (9 %)"],
  "goods-19": ["E3B9", "Revente en l’état (19 %)"],
  "services-19": ["E3B (autres)", "Autres : prestations de services (19 %)"],
};

/** The 20th of the next month, moved past a Friday or Saturday. */
export function deadlineFor(month: string): string {
  const date = new Date(`${addMonths(month, 1)}-20T12:00:00Z`);
  while (date.getUTCDay() === 5 || date.getUTCDay() === 6) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

type Due = { month: string; sale: Sale; share: number; why: string }; // share of the invoice becoming due

/** When each sale's TVA becomes due, as a share of the invoice. */
export function dueDates(sales: Sale[], movements: Movement[], until: string): Due[] {
  const out: Due[] = [];
  for (const sale of sales) {
    const onReceipt = sale.nature === "services" || sale.publicClient;
    if (sale.creditOf) {
      // A credit note reverses what was due on delivery; refunds reverse what was due on receipt.
      if (!onReceipt) out.push({ month: monthOf(sale.date), sale, share: -1, why: "avoir" });
      continue;
    }
    if (!onReceipt) {
      out.push({ month: monthOf(sale.date), sale, share: 1, why: "livraison (biens)" });
      continue;
    }
    // A cancelled invoice replaced by another for the same order: the money belongs to the new one.
    if (sale.cancelled && sales.some((o) => o !== sale && o.orderId === sale.orderId && !o.cancelled && !o.creditOf)) continue;
    const received = movements
      .filter((m) => m.orderId && m.orderId === sale.orderId && (m.direction === "in" || m.category === "refund"))
      .sort((a, b) => a.date.localeCompare(b.date));
    let paid = 0;
    let taken = 0;
    const take = (month: string, share: number, why: string) => {
      const next = Math.max(0, Math.min(1, share));
      if (next === taken) return;
      out.push({ month, sale, share: next - taken, why });
      taken = next;
    };
    // Public goods left unpaid a year after delivery become due anyway.
    const [y, m, d] = sale.date.split("-");
    const limit = sale.publicClient && sale.nature === "goods" ? `${Number(y) + 1}-${m}-${d}` : "";
    for (const movement of received) {
      if (limit && movement.date > limit && taken < 1) take(monthOf(limit), 1, "un an après livraison (marché public)");
      paid += movement.direction === "in" ? movement.amountCents : -movement.amountCents;
      take(monthOf(movement.date), sale.netCents ? paid / sale.netCents : 1, movement.direction === "in" ? "encaissement" : "remboursement");
    }
    if (limit && limit <= until && taken < 1) take(monthOf(limit), 1, "un an après livraison (marché public)");
  }
  return out;
}

/** Rounds cumulative shares so that a fully paid invoice declares exactly its TVA. */
function portions(dues: Due[]) {
  const seen = new Map<string, number>();
  return dues.map((due) => {
    const before = seen.get(due.sale.id) ?? 0;
    const after = before + due.share;
    seen.set(due.sale.id, after);
    const part = (total: number) => Math.round(total * after) - Math.round(total * before);
    return { ...due, taxes: due.sale.taxes.map((t) => ({ rate: t.rate, baseCents: part(t.baseCents), taxCents: part(t.taxCents) })), stampCents: part(due.sale.stampCents) };
  });
}

/** Deductible TVA by month: goods and assets on the invoice date, services as paid. */
export function deductions(purchases: Purchase[], movements: Movement[]) {
  const out: { month: string; purchase: Purchase; vatCents: number; asset: boolean }[] = [];
  for (const p of purchases) {
    if (!p.deductible || !p.vatCents || cashBlocked(p, movements)) continue;
    const asset = isAssetAccount(p.account);
    if (isGoodsAccount(p.account)) {
      out.push({ month: monthOf(p.date), purchase: p, vatCents: p.vatCents, asset });
      continue;
    }
    const total = p.htCents + p.vatCents + p.stampCents;
    let paid = 0;
    let taken = 0;
    for (const m of movements.filter((x) => x.purchaseId === p.id && x.direction === "out").sort((a, b) => a.date.localeCompare(b.date))) {
      paid += m.amountCents;
      const next = Math.round(p.vatCents * Math.min(1, total ? paid / total : 1));
      if (next !== taken) out.push({ month: monthOf(m.date), purchase: p, vatCents: next - taken, asset });
      taken = next;
    }
  }
  return out;
}

export function declarations(sales: Sale[], purchases: Purchase[], movements: Movement[], options: { startMonth: string; openingCreditCents: number; until: string }): MonthDeclaration[] {
  const dues = portions(dueDates(sales, movements, options.until));
  const deducted = deductions(purchases, movements);
  const last = monthOf(options.until);
  const firsts = [options.startMonth, ...dues.map((d) => d.month), ...deducted.map((d) => d.month)].sort();
  const months: MonthDeclaration[] = [];
  let credit = options.openingCreditCents;
  for (let month = firsts[0]; month <= last; month = addMonths(month, 1)) {
    const rows = new Map<string, VatRow>();
    const lines: Line[] = [];
    let exempt = 0;
    let stamp = 0;
    for (const due of dues.filter((d) => d.month === month)) {
      let base = 0;
      let tax = 0;
      for (const t of due.taxes) {
        if (!t.rate) {
          exempt += t.baseCents;
          continue;
        }
        const key = `${due.sale.nature}-${Math.round(t.rate * 100)}`;
        const [code, label] = ROW[key] ?? ["E3B (autres)", `Autres (${Math.round(t.rate * 100)} %)`];
        const row = rows.get(key) ?? { code, label, rate: t.rate, baseCents: 0, taxCents: 0 };
        row.baseCents += t.baseCents;
        row.taxCents += t.taxCents;
        rows.set(key, row);
        base += t.baseCents;
        tax += t.taxCents;
      }
      stamp += due.stampCents;
      if (base || tax) lines.push({ saleId: due.sale.id, number: due.sale.number, client: due.sale.client, date: due.sale.date, baseCents: base, taxCents: tax, why: due.why });
    }
    const collected = [...rows.values()].reduce((sum, r) => sum + r.taxCents, 0);
    const goods = deducted.filter((d) => d.month === month && !d.asset).reduce((sum, d) => sum + d.vatCents, 0);
    const assets = deducted.filter((d) => d.month === month && d.asset).reduce((sum, d) => sum + d.vatCents, 0);
    const balance = collected - goods - assets - credit;
    months.push({
      month,
      rows: [...rows.values()].sort((a, b) => a.code.localeCompare(b.code)),
      exemptCents: exempt,
      lines,
      collectedCents: collected,
      creditInCents: credit,
      goodsDeductibleCents: goods,
      assetDeductibleCents: assets,
      dueCents: Math.max(0, balance),
      creditOutCents: Math.max(0, -balance),
      stampCents: stamp,
      deadline: deadlineFor(month),
    });
    credit = Math.max(0, -balance);
  }
  return months;
}

export type MonthState = "filed" | "paid" | "late" | "due" | "open" | "empty";

export function stateOf(d: MonthDeclaration, filing: Filing | undefined, today: string): MonthState {
  if (filing?.paidOn) return "paid";
  if (filing?.filedOn && !d.dueCents && !d.stampCents) return "filed";
  if (d.month >= monthOf(today)) return "open";
  if (!d.collectedCents && !d.stampCents && !d.goodsDeductibleCents && !d.assetDeductibleCents) return filing?.filedOn ? "filed" : "empty";
  if (today > d.deadline) return filing?.filedOn && !d.dueCents ? "filed" : "late";
  return filing?.filedOn ? "filed" : "due";
}

/**
 * An estimate of what lateness costs: 10 % for a late return (art. 115 CTCA), and 10 % plus 3 % a month
 * for late payment, up to 25 % (art. 402-2 CIDTA); 15 % in all if both happen within the deadline's month.
 */
export function penaltyEstimate(taxCents: number, deadline: string, today: string): number {
  if (!taxCents || today <= deadline) return 0;
  if (today.slice(0, 7) === deadline.slice(0, 7)) return Math.round(taxCents * 0.15);
  const start = addMonths(deadline.slice(0, 7), 1);
  const [sy, sm] = start.split("-").map(Number);
  const [ty, tm] = today.slice(0, 7).split("-").map(Number);
  const months = (ty - sy) * 12 + (tm - sm) + 1;
  return Math.round(taxCents * (0.1 + Math.min(0.25, 0.1 + 0.03 * months)));
}
