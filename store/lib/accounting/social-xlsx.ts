// The annual accounts workbook, laid out like the company's filed "comptes sociaux": actif, passif
// and compte de résultats, each in French and Arabic, with this year and the one before.
import { column, STYLE, xlsx, type Cell, type Sheet } from "../xlsx";
import { ASSETS, LIABILITIES, RESULTS, sum, type Row, type YearValues } from "./social";

export type WorkbookInput = { year: number; asOf: string; now: YearValues; before: YearValues; header: { fr: string[]; ar: string[] } };

const dz = (cents: number) => cents / 100;
const fr = (day: string) => day.split("-").reverse().join("/");

type Grid = { rows: Cell[][]; merges: string[] };
const grid = (): Grid => ({ rows: [], merges: [] });
const set = (g: Grid, r: number, c: number, cell: Cell) => {
  while (g.rows.length < r) g.rows.push([]);
  const row = g.rows[r - 1];
  while (row.length < c) row.push(null);
  row[c] = cell;
};
const merge = (g: Grid, r1: number, c1: number, r2: number, c2: number) => g.merges.push(`${column(c1)}${r1}:${column(c2)}${r2}`);
/** A line across the sheet. */
const across = (g: Grid, r: number, width: number, v: string, s: number) => {
  set(g, r, 0, { v, s });
  if (width > 1) merge(g, r, 0, r, width - 1);
};
const heading = (g: Grid, lines: string[], width: number, style: number) => lines.forEach((line, i) => across(g, i + 1, width, line, i === 0 ? STYLE.title : style));

/** A figure's formula: the total's own rows in the same column. */
const summed = (col: number, rows: number[]) => `SUM(${rows.map((r) => `${column(col)}${r}`).join(",")})`;

function balanceSheet(rows: Row[], first: number, rowOf: Map<string, number>) {
  rows.forEach((row, i) => rowOf.set(row.key, first + i));
}

export function accountsWorkbook({ year, asOf, now, before, header }: WorkbookInput): Buffer {
  const closed = asOf >= `${year}-12-31`;
  const closing = closed ? `31/12/${year}` : `${fr(asOf)} (provisoire)`;
  const closingAr = closed ? `السنة المالية المقفلة في: 31/12/${year}` : `وضعية مؤقتة إلى غاية: ${fr(asOf)}`;
  const gross = (v: YearValues) => (k: string) => v.actif[k]?.[0] ?? 0;
  const amort = (v: YearValues) => (k: string) => v.actif[k]?.[1] ?? 0;
  const net = (v: YearValues) => (k: string) => gross(v)(k) - amort(v)(k);
  const passif = (v: YearValues) => (k: string) => v.passif[k] ?? 0;
  const cdr = (v: YearValues) => (k: string) => v.cdr[k] ?? 0;
  const sheets: Sheet[] = [];

  // Actif: French (label, gross, depreciation, net, net N-1) and Arabic (the same, mirrored).
  for (const arabic of [false, true]) {
    const g = grid();
    heading(g, arabic ? header.ar : header.fr, 5, arabic ? STYLE.arabicLine : STYLE.center);
    const top = Math.max((arabic ? header.ar : header.fr).length + 2, 8);
    const at = arabic ? { prior: 0, net: 1, amort: 2, gross: 3, label: 4 } : { label: 0, gross: 1, amort: 2, net: 3, prior: 4 };
    if (arabic) {
      set(g, top + 1, 2, { v: closingAr, s: STYLE.bold });
      merge(g, top + 1, 2, top + 1, 3);
      set(g, top + 2, 2, { v: "الميزانية (الأصول)", s: STYLE.bold });
      merge(g, top + 2, 2, top + 2, 3);
    } else {
      set(g, top, 1, { v: "Exercice clos le", s: STYLE.bold });
      set(g, top, 2, { v: closing, s: STYLE.bold });
      across(g, top + 1, 5, "BILAN (ACTIF)", STYLE.title);
    }
    const h = top + 3;
    if (arabic) {
      set(g, h, 0, { v: year - 1, s: STYLE.head });
      set(g, h, 1, { v: year, s: STYLE.head });
      set(g, h, 2, { s: STYLE.head });
      set(g, h, 3, { s: STYLE.head });
      merge(g, h, 1, h, 3);
      set(g, h, 4, { v: "الأصل", s: STYLE.head });
      set(g, h + 1, 4, { s: STYLE.head });
      merge(g, h, 4, h + 1, 4);
    } else {
      set(g, h, 0, { v: "ACTIF", s: STYLE.head });
      set(g, h + 1, 0, { s: STYLE.head });
      merge(g, h, 0, h + 1, 0);
      set(g, h, 1, { v: year, s: STYLE.head });
      set(g, h, 2, { s: STYLE.head });
      set(g, h, 3, { s: STYLE.head });
      merge(g, h, 1, h, 3);
      set(g, h, 4, { v: year - 1, s: STYLE.head });
    }
    const titles = arabic ? { prior: "صافي", net: "صافي", amort: "الاهتلاكات، الموزونات وخسائر القيمة", gross: "المبالغ الإجمالية" } : { gross: "Montants bruts", amort: "Amortissements, provisions et pertes de valeur", net: "Net", prior: "Net" };
    for (const [k, v] of Object.entries(titles)) set(g, h + 1, at[k as keyof typeof titles], { v, s: STYLE.head });
    const rowOf = new Map<string, number>();
    balanceSheet(ASSETS, h + 2, rowOf);
    for (const row of ASSETS) {
      const r = rowOf.get(row.key)!;
      const bold = !!(row.head || row.of);
      set(g, r, at.label, { v: arabic ? row.ar : row.fr, s: arabic ? (bold ? STYLE.arabicBold : STYLE.arabic) : bold ? STYLE.labelBold : STYLE.label });
      const style = bold ? STYLE.numberBold : STYLE.number;
      const rows = row.of?.map((k) => rowOf.get(k)!);
      const figure = (col: number, value: number): Cell => (row.head ? { s: style } : rows ? { f: summed(col, rows), v: dz(value), s: style } : { v: value ? dz(value) : "", s: style });
      set(g, r, at.gross, figure(at.gross, sum(ASSETS, row.key, gross(now))));
      set(g, r, at.amort, figure(at.amort, sum(ASSETS, row.key, amort(now))));
      const empty = !row.of && !sum(ASSETS, row.key, gross(now)) && !sum(ASSETS, row.key, amort(now));
      set(g, r, at.net, row.head || empty ? { s: style } : { f: `${column(at.gross)}${r}-${column(at.amort)}${r}`, v: dz(sum(ASSETS, row.key, net(now))), s: style });
      set(g, r, at.prior, figure(at.prior, sum(ASSETS, row.key, net(before))));
    }
    sheets.push({ name: arabic ? "ACTIF AR" : "ACTIF FR", cols: arabic ? [16, 16, 22, 18, 46] : [44, 16, 22, 16, 16], rows: g.rows, merges: g.merges });
  }

  // Passif: French (label, N, N-1) and Arabic (N-1, N, label over two columns).
  for (const arabic of [false, true]) {
    const g = grid();
    const width = arabic ? 4 : 3;
    heading(g, arabic ? header.ar : header.fr, width, arabic ? STYLE.arabicLine : STYLE.center);
    const top = Math.max((arabic ? header.ar : header.fr).length + 2, 8);
    const at = arabic ? { prior: 0, now: 1, label: 2 } : { label: 0, now: 1, prior: 2 };
    if (arabic) {
      set(g, top + 1, 1, { v: closingAr, s: STYLE.bold });
      merge(g, top + 1, 1, top + 1, 2);
      set(g, top + 2, 1, { v: "الميزانية (الخصوم)", s: STYLE.bold });
      merge(g, top + 2, 1, top + 2, 2);
    } else {
      set(g, top, 0, { v: "Exercice clos le", s: STYLE.bold });
      set(g, top, 1, { v: closing, s: STYLE.bold });
      across(g, top + 1, width, "BILAN (PASSIF)", STYLE.title);
    }
    const h = top + 3;
    set(g, h, at.label, { v: arabic ? "الخصوم" : "PASSIF", s: STYLE.head });
    if (arabic) {
      set(g, h, 3, { s: STYLE.head });
      merge(g, h, 2, h, 3);
    }
    set(g, h, at.now, { v: year, s: STYLE.head });
    set(g, h, at.prior, { v: year - 1, s: STYLE.head });
    const rowOf = new Map<string, number>();
    balanceSheet(LIABILITIES, h + 1, rowOf);
    for (const row of LIABILITIES) {
      const r = rowOf.get(row.key)!;
      const bold = !!(row.head || row.of);
      set(g, r, at.label, { v: arabic ? row.ar : row.fr, s: arabic ? (bold ? STYLE.arabicBold : STYLE.arabic) : bold ? STYLE.labelBold : STYLE.label });
      if (arabic) {
        set(g, r, 3, { s: STYLE.arabic });
        merge(g, r, 2, r, 3);
      }
      const style = bold ? STYLE.numberBold : STYLE.number;
      const rows = row.of?.map((k) => rowOf.get(k)!);
      for (const [col, values] of [[at.now, now], [at.prior, before]] as const) {
        const value = row.head ? 0 : sum(LIABILITIES, row.key, passif(values));
        set(g, r, col, row.head ? { s: style } : rows ? { f: summed(col, rows), v: dz(value), s: style } : { v: value ? dz(value) : "", s: style });
      }
    }
    sheets.push({ name: arabic ? "PASSIF AR" : "PASSIF FR", cols: arabic ? [18, 18, 30, 30] : [52, 18, 18], rows: g.rows, merges: g.merges });
  }

  // Compte de résultats: each year in a debit and a credit column.
  for (const arabic of [false, true]) {
    const g = grid();
    heading(g, arabic ? header.ar : header.fr, 5, arabic ? STYLE.arabicLine : STYLE.center);
    const top = Math.max((arabic ? header.ar : header.fr).length + 2, 8);
    across(g, top, 5, arabic ? (closed ? `الفترة من 01/01/${year} إلى 31/12/${year}` : `الفترة من 01/01/${year} إلى ${fr(asOf)} (مؤقت)`) : `Exercice du 01/01/${year} au ${closed ? `31/12/${year}` : `${fr(asOf)} (provisoire)`}`, STYLE.bold);
    across(g, top + 1, 5, arabic ? "حساب النتائج" : "COMPTE DE RESULTAT", STYLE.title);
    const h = top + 3;
    const at = arabic ? { prior: 0, now: 2, label: 4 } : { label: 0, now: 1, prior: 3 };
    set(g, h, at.label, { v: arabic ? "الفصول" : "Rubriques", s: STYLE.head });
    set(g, h + 1, at.label, { s: STYLE.head });
    merge(g, h, at.label, h + 1, at.label);
    for (const [col, y] of [[at.now, year], [at.prior, year - 1]] as const) {
      set(g, h, col, { v: y, s: STYLE.head });
      set(g, h, col + 1, { s: STYLE.head });
      merge(g, h, col, h, col + 1);
      set(g, h + 1, col, { v: arabic ? "المدين - دج" : "DEBIT", s: STYLE.head });
      set(g, h + 1, col + 1, { v: arabic ? "الدائن - دج" : "CREDIT", s: STYLE.head });
    }
    const rowOf = new Map<string, number>();
    balanceSheet(RESULTS, h + 2, rowOf);
    for (const row of RESULTS) {
      const r = rowOf.get(row.key)!;
      const bold = !!row.of;
      set(g, r, at.label, { v: arabic ? row.ar : row.fr, s: arabic ? (bold ? STYLE.arabicBold : STYLE.arabic) : bold ? STYLE.labelBold : STYLE.label });
      const style = bold ? STYLE.numberBold : STYLE.number;
      const rows = row.of?.map((k) => rowOf.get(k)!);
      for (const [col, values] of [[at.now, now], [at.prior, before]] as const) {
        const value = sum(RESULTS, row.key, cdr(values));
        const debit = Math.max(0, -value);
        const credit = Math.max(0, value);
        if (rows) {
          const d = summed(col, rows);
          const c = summed(col + 1, rows);
          set(g, r, col, { f: `MAX(0,${d}-${c})`, v: dz(debit), s: style });
          set(g, r, col + 1, { f: `MAX(0,${c}-${d})`, v: dz(credit), s: style });
        } else {
          set(g, r, col, { v: debit ? dz(debit) : "", s: style });
          set(g, r, col + 1, { v: credit ? dz(credit) : "", s: style });
        }
      }
    }
    sheets.push({ name: arabic ? "CDR AR" : "CDR FR", cols: arabic ? [16, 16, 16, 16, 52] : [56, 16, 16, 16, 16], rows: g.rows, merges: g.merges });
  }
  return xlsx(sheets);
}
