// The annual accounts as the company files them (SCF presentation): balance sheet and compte de
// résultats row for row, in French and Arabic. A year already filed keeps its filed figures; later
// years are computed from the entries.
import type { Entry } from "./ledger";

export type Row = { key: string; fr: string; ar: string; head?: boolean; of?: string[] };

const item = (key: string, fr: string, ar: string): Row => ({ key, fr, ar });
const head = (key: string, fr: string, ar: string): Row => ({ key, fr, ar, head: true });
const total = (key: string, fr: string, ar: string, of: string[]): Row => ({ key, fr, ar, of });

export const ASSETS: Row[] = [
  head("h1", "ACTIFS NON COURANTS", "أصول غير جارية"),
  item("goodwill", "Ecart d’acquisition", "فارق الاستحواذ"),
  item("intangible", "Immobilisations incorporelles", "الأصول غير الملموسة"),
  item("tangible", "Immobilisations corporelles", "الأصول الملموسة"),
  item("land", "Terrains", "الأراضي"),
  item("buildings", "Bâtiments", "المباني"),
  item("otherTangible", "Autres immobilisations corporelles", "أصول ملموسة أخرى"),
  item("concession", "Immobilisations en concession", "الأصول في التنازلات"),
  item("inProgress", "Immobilisations encours", "الأصول الجارية"),
  item("financial", "Immobilisations financières", "الأصول المالية"),
  item("equityMethod", "Titres mis en équivalence", "الأسهم المُعادلة"),
  item("participations", "Autres participations et créances rattachées", "المشاركات الأخرى والمطالب المالية المرتبطة"),
  item("securities", "Autres titres immobilisés", "الأوراق المالية الأخرى المُثبتة"),
  item("loansGiven", "Prêts et autres actifs financiers non courants", "القروض والأصول المالية الأخرى غير الجارية"),
  item("deferred", "Impôts différés actif", "أصول الضرائب المؤجلة"),
  total("nonCurrent", "TOTAL ACTIF NON COURANT", "إجمالي الأصول غير الجارية", ["goodwill", "intangible", "tangible", "financial", "deferred"]),
  head("h2", "ACTIF COURANT", "الأصول الجارية"),
  item("stocks", "Stocks et encours", "المخزون والأصول الجارية"),
  head("h3", "Créances et emplois assimilés", "المطالب والوظائف المشابهة"),
  item("customers", "Clients", "العملاء"),
  item("debtors", "Autres débiteurs", "المدينون الآخرون"),
  item("taxAssets", "Impôts et assimilés", "الضرائب والمشابهات"),
  item("otherReceivables", "Autres créances et emplois assimilés", "المطالب والوظائف المشابهة الأخرى"),
  head("h4", "Disponibilités et assimilés", "الأموال النقدية والمشابهات"),
  item("placements", "Placements et autres actifs financiers courants", "الاستثمارات والأصول المالية الأخرى الجارية"),
  item("cash", "Trésorerie", "الخزانة"),
  total("current", "TOTAL ACTIF COURANT", "إجمالي الأصول الجارية", ["stocks", "customers", "debtors", "taxAssets", "otherReceivables", "placements", "cash"]),
  total("assets", "TOTAL GENERAL ACTIF", "إجمالي الأصول العام", ["nonCurrent", "current"]),
];

export const LIABILITIES: Row[] = [
  head("h1", "CAPITAUX PROPRES", "رأس المال الخاص"),
  item("capital", "Capital émis", "رأس المال المصدر"),
  item("uncalled", "Capital non appelé", "رأس المال غير المستدعى"),
  item("reserves", "Primes et réserves - Réserves consolidées (1)", "الاحتياطيات والاحتياطيات المدفوعة - الاحتياطيات الموحدة (1)"),
  item("revaluation", "Ecarts de réévaluation", "فروقات إعادة التقييم"),
  item("equivalence", "Ecart d’équivalence (1)", "فارق المكافئة"),
  item("result", "Résultat net - Résultat net part du groupe (1)", "صافي الربح - جزء من الربح للمجموعة (1)"),
  item("retained", "Autres capitaux propres - Report à nouveau", "رأس المال الإضافي - تقرير جديد"),
  item("groupShare", "Part de la société consolidante (1)", "حصة الشركة الأم"),
  item("minority", "Part des minoritaires (1)", "حصة الأقلية"),
  total("equity", "TOTAL I", "المجموع", ["capital", "uncalled", "reserves", "revaluation", "equivalence", "result", "retained", "groupShare", "minority"]),
  head("h2", "PASSIFS NON COURANTS", "الالتزامات غير الجارية"),
  item("loans", "Emprunts et dettes financières", "القروض والديون المالية"),
  item("taxProvisions", "Impôts (différés et provisionnés)", "الضرائب (مؤجلة ومحتجزة)"),
  item("otherLongDebts", "Autres dettes non courantes", "الديون الأخرى غير الجارية"),
  item("provisions", "Provisions et produits constatés d’avance", "الاحتياطيات والإيرادات المسجلة مقدمًا"),
  total("longDebts", "TOTAL PASSIFS NON COURANTS II", "المجموع الإجمالي للالتزامات غير الجارية", ["loans", "taxProvisions", "otherLongDebts", "provisions"]),
  head("h3", "PASSIFS COURANTS", "الالتزامات الجارية"),
  item("suppliers", "Fournisseurs et comptes rattachés", "الموردين والحسابات المرتبطة"),
  item("taxes", "Impôts", "الضرائب"),
  item("otherDebts", "Autres dettes", "الديون الأخرى"),
  item("treasury", "Trésorerie Passif", "الخزينة المستحقة"),
  total("shortDebts", "TOTAL PASSIFS COURANTS III", "المجموع الإجمالي الخصوم الجارية", ["suppliers", "taxes", "otherDebts", "treasury"]),
  total("liabilities", "TOTAL GENERAL PASSIF", "المجموع الإجمالي للخصوم", ["equity", "longDebts", "shortDebts"]),
];

export const RESULTS: Row[] = [
  item("goods", "Ventes de marchandises", "مبيعات السلع"),
  item("made", "Produits fabriqués", "منتجات مصنعة"),
  item("services", "Prestations de services", "عرض الخدمات"),
  item("works", "Vente de travaux", "بيع الأعمال"),
  item("ancillary", "Produits annexes", "منتجات إضافية"),
  item("rebates", "Rabais, remises, ristournes accordés", "خصومات، تخفيضات، وعوائد ممنوحة"),
  total("turnover", "Chiffre d’affaires net des rabais, remises, ristournes", "صافي الإيرادات بعد الخصومات، التخفيضات، والعوائد", ["goods", "made", "services", "works", "ancillary", "rebates"]),
  item("stockChange", "Production stockée ou déstockée", "إنتاج مخزن أو مستخرج"),
  item("ownWork", "Production immobilisée", "إنتاج متعطل"),
  item("subsidies", "Subventions d’exploitation", "منح تشغيلية"),
  total("production", "I - Production de l’exercice", "1-إنتاج الفترة", ["turnover", "stockChange", "ownWork", "subsidies"]),
  item("purchGoods", "Achats de marchandises vendues", "مشتريات السلع المباعة"),
  item("raw", "Matières premières", "المواد الخام"),
  item("supplies", "Autres approvisionnements", "توريدات أخرى"),
  item("stockVar", "Variations des stocks", "تغيرات في المخزون"),
  item("studies", "Achats d’études et de prestations de services", "مشتريات الدراسات وخدمات الخدمة"),
  item("otherConsumption", "Autres consommations", "استهلاكات أخرى"),
  item("purchaseRebates", "Rabais, remises, ristournes obtenus sur achats", "خصومات، تخفيضات، وعوائد حصل عليها على المشتريات الخارجية"),
  item("subcontract", "Sous-traitance générale", "تعهدات تحت المقاولة العامة"),
  item("rent", "Locations", "تأجيرات"),
  item("maintenance", "Entretien, réparations et maintenance", "صيانة، إصلاحات، وصيانة"),
  item("insurance", "Primes d’assurances", "مكافآت التأمين"),
  item("external", "Personnel extérieur à l’entreprise", "موظفون خارجيون للشركة"),
  item("fees", "Rémunération d’intermédiaires et honoraires", "مكافأة الوسطاء والرسوم الاستشارية"),
  item("advertising", "Publicité", "إعلانات"),
  item("travel", "Déplacements, missions et réceptions", "سفر، مهام، واستقبال"),
  item("otherServices", "Autres services", "خدمات أخرى"),
  item("serviceRebates", "Rabais, remises, ristournes obtenus sur services extérieurs", "خصومات، تخفيضات، وعوائد حصل عليها على الخدمات"),
  total("consumption", "II - Consommations de l’exercice", "2-استهلاكات الفترة", ["purchGoods", "raw", "supplies", "stockVar", "studies", "otherConsumption", "purchaseRebates", "subcontract", "rent", "maintenance", "insurance", "external", "fees", "advertising", "travel", "otherServices", "serviceRebates"]),
  total("added", "III - Valeur ajoutée d’exploitation (I-II)", "3-القيمة المضافة للتشغيل (I-II)", ["production", "consumption"]),
  item("payroll", "Charges de personnel", "نفقات العمالة"),
  item("levies", "Impôts, taxes et versements assimilés", "الضرائب والرسوم والمدفوعات المشابهة"),
  total("ebe", "IV - Excédent brut d’exploitation", "4-الفائض الخام للتشغيل", ["added", "payroll", "levies"]),
  item("otherIncome", "Autres produits opérationnels", "الإيرادات التشغيلية الأخرى"),
  item("otherCharges", "Autres charges opérationnelles", "النفقات التشغيلية الأخرى"),
  item("depreciation", "Dotations aux amortissements", "تخصيصات الإهتلاكات"),
  item("provision", "Provision", "احتياطي"),
  item("impairment", "Pertes de valeur", "خسائر قيمة"),
  item("reversals", "Reprise sur pertes de valeur et provisions", "استعادة على خسائر القيمة والاحتياطيات"),
  total("operating", "V - Résultat opérationnel", "5-نتيجة التشغيل", ["ebe", "otherIncome", "otherCharges", "depreciation", "provision", "impairment", "reversals"]),
  item("financialIncome", "Produits financiers", "الإيرادات المالية"),
  item("financialCharges", "Charges financières", "النفقات المالية"),
  total("financialResult", "VI - Résultat financier", "6-نتيجة مالية", ["financialIncome", "financialCharges"]),
  total("ordinary", "VII - Résultat ordinaire (V+VI)", "7-النتيجة العادية (V+VI)", ["operating", "financialResult"]),
  item("extraIncome", "Eléments extraordinaires (produits)", "العناصر الاستثنائية (إيرادات)"),
  item("extraCharges", "Eléments extraordinaires (charges)", "العناصر الاستثنائية (نفقات)"),
  total("extraResult", "VIII - Résultat extraordinaire", "8-النتيجة الاستثنائية", ["extraIncome", "extraCharges"]),
  item("tax", "Impôts exigibles sur résultats", "الضرائب المستحقة على النتائج"),
  item("deferredTax", "Impôts différés (variations) sur résultats", "الضرائب المؤجلة (تغيرات) على النتائج"),
  total("net", "IX - Résultat net de l’exercice", "9-صافي نتيجة الفترة", ["ordinary", "extraResult", "tax", "deferredTax"]),
];

/** Result accounts by prefix: the longest one that matches wins. */
const RESULT_ACCOUNTS: [string, string][] = [
  ["700", "goods"], ["701", "made"], ["702", "made"], ["703", "made"], ["705", "services"], ["706", "services"], ["704", "works"], ["708", "ancillary"], ["709", "rebates"], ["72", "stockChange"], ["73", "ownWork"], ["74", "subsidies"],
  ["600", "purchGoods"], ["601", "raw"], ["602", "supplies"], ["603", "stockVar"], ["604", "studies"], ["60", "otherConsumption"], ["609", "purchaseRebates"], ["611", "subcontract"], ["613", "rent"], ["614", "rent"], ["615", "maintenance"], ["616", "insurance"],
  ["621", "external"], ["622", "fees"], ["623", "advertising"], ["625", "travel"], ["619", "serviceRebates"], ["629", "serviceRebates"], ["61", "otherServices"], ["62", "otherServices"], ["63", "payroll"], ["64", "levies"], ["75", "otherIncome"], ["65", "otherCharges"],
  ["681", "depreciation"], ["686", "impairment"], ["687", "impairment"], ["688", "impairment"], ["68", "provision"], ["78", "reversals"], ["76", "financialIncome"], ["66", "financialCharges"], ["77", "extraIncome"], ["67", "extraCharges"],
  ["692", "deferredTax"], ["693", "deferredTax"], ["69", "tax"], ["7", "ancillary"], ["6", "otherServices"],
];
const resultRow = (account: string) => RESULT_ACCOUNTS.filter(([p]) => account.startsWith(p)).sort((a, b) => b[0].length - a[0].length)[0][1];

/** Where a balance sheet account stands; for third parties and treasury the sign of its balance decides. */
function balanceRow(account: string, balance: number): { side: "actif" | "passif"; key: string; amort?: boolean } {
  const is = (...prefixes: string[]) => prefixes.some((p) => account.startsWith(p));
  const actif = (key: string, amort?: boolean) => ({ side: "actif" as const, key, amort });
  const passif = (key: string) => ({ side: "passif" as const, key });
  if (is("280", "290")) return actif("intangible", true);
  if (is("296", "297")) return actif("financial", true);
  if (is("28", "29")) return actif("tangible", true);
  if (is("207")) return actif("goodwill");
  if (is("20")) return actif("intangible");
  if (is("26", "27")) return actif("financial");
  if (is("2")) return actif("tangible");
  if (is("39")) return actif("stocks", true);
  if (is("3")) return actif("stocks");
  if (is("491")) return actif("customers", true);
  if (is("133")) return actif("deferred");
  if (is("101")) return passif("capital");
  if (is("109")) return passif("uncalled");
  if (is("104", "106")) return passif("reserves");
  if (is("105")) return passif("revaluation");
  if (is("107")) return passif("equivalence");
  if (is("134", "155")) return passif("taxProvisions");
  if (is("131", "132", "15")) return passif("provisions");
  if (is("16", "17")) return passif("loans");
  if (is("1")) return passif("retained");
  if (balance > 0) return actif(is("41") ? "customers" : is("44") ? "taxAssets" : is("50") ? "placements" : is("5") ? "cash" : "debtors");
  return passif(is("40") ? "suppliers" : is("44") ? "taxes" : is("5") ? "treasury" : "otherDebts");
}

/** A year's figures: assets [gross, depreciation], liabilities, and results as credit minus debit. */
export type YearValues = { actif: Record<string, [gross: number, amort: number]>; passif: Record<string, number>; cdr: Record<string, number> };
export type Heading = { fr: string[]; ar: string[] };
/** What was filed, and the company's heading lines on those statements (a year may carry its own). */
export type FiledAccounts = { header: Heading; years: Record<string, YearValues & { header?: Heading }> };
/** The heading of a year's statements: the company may have had another name, form or address then. */
export const headingOf = (filed: FiledAccounts | null, year: number): Heading | undefined => filed?.years[year]?.header ?? filed?.header;

export function computeYear(entries: Entry[], year: number, today: string): YearValues {
  const end = `${year}-12-31` < today ? `${year}-12-31` : today;
  const start = `${year}-01-01`;
  const balances = new Map<string, number>(); // debit minus credit, up to the end of the year
  const values: YearValues = { actif: {}, passif: {}, cdr: {} };
  let earlier = 0;
  let now = 0;
  for (const e of entries) {
    if (e.date > end) continue;
    for (const l of e.lines) {
      const amount = l.debit - l.credit;
      if (/^[67]/.test(l.account)) {
        if (e.date < start) earlier -= amount;
        else {
          now -= amount;
          const key = resultRow(l.account);
          values.cdr[key] = (values.cdr[key] ?? 0) - amount;
        }
      } else balances.set(l.account, (balances.get(l.account) ?? 0) + amount);
    }
  }
  for (const [account, balance] of balances) {
    if (!balance) continue;
    const row = balanceRow(account, balance);
    if (row.side === "passif") values.passif[row.key] = (values.passif[row.key] ?? 0) - balance;
    else {
      const [gross, amort] = values.actif[row.key] ?? [0, 0];
      values.actif[row.key] = row.amort ? [gross, amort - balance] : [gross + balance, amort];
    }
  }
  if (now) values.passif.result = (values.passif.result ?? 0) + now;
  if (earlier) values.passif.retained = (values.passif.retained ?? 0) + earlier;
  return values;
}

export const valuesOf = (entries: Entry[], filed: FiledAccounts | null, year: number, today: string): YearValues =>
  filed?.years[year] ?? computeYear(entries, year, today);

/** A row's figure from the items, totals adding up their own rows. */
export function sum(rows: Row[], key: string, of: (itemKey: string) => number): number {
  const row = rows.find((r) => r.key === key)!;
  return row.of ? row.of.reduce((s, k) => s + sum(rows, k, of), 0) : of(key);
}
