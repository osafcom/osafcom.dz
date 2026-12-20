import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeCsv, parseCsv, toCsv } from "../lib/csv";
import { computeTotals, stampDuty } from "../lib/documents/totals";
import { amountInWords, numberToWords } from "../lib/documents/words";
import { erpSteps } from "../lib/erp";
import { parseSpecs } from "../lib/forms";
import { formatDZD, htFromTtc, parseDZD, ttcFromHt, dinarsInput } from "../lib/money";
import { hashPassword, verifyPassword } from "../lib/password";
import { availability, discountPercent } from "../lib/product";
import { displayPhone, normalizePhone, slugify } from "../lib/text";

test("amounts typed in any local style become centimes", () => {
  for (const [input, expected] of [
    ["12500", 1_250_000],
    ["12 500", 1_250_000],
    ["12.500", 1_250_000],
    ["12,500", 1_250_000],
    ["12500,50", 1_250_050],
    ["1.250.000 DA", 125_000_000],
    ["1.250,75", 125_075],
    ["1,250.75", 125_075],
    ["900 دج", 90_000],
  ] as const) {
    assert.equal(parseDZD(input), expected, input);
  }
  for (const bad of ["", "abc", "-5", "12..5", "1,2,3"]) assert.equal(parseDZD(bad), null, bad);
});

test("tax is extracted from and added back to prices", () => {
  assert.equal(htFromTtc(11_900, "TVA_19"), 10_000);
  assert.equal(ttcFromHt(10_000, "TVA_19"), 11_900);
  assert.equal(htFromTtc(5_000, "EXEMPT"), 5_000);
  // One format everywhere (fr-DZ), and what a field shows can be read back.
  assert.match(formatDZD(1_250_000, "fr"), /^12\s500 DA$/u);
  assert.match(formatDZD(1_250_050, "en"), /^12\s500,50 DZD$/u);
  for (const cents of [0, 5, 150_000, 123_456_789]) assert.equal(parseDZD(dinarsInput(cents)), cents, String(cents));
});

test("Algerian phone numbers are normalised and refused otherwise", () => {
  assert.equal(normalizePhone("0550 89 43 48"), "+213550894348");
  assert.equal(normalizePhone("+213 550-894-348"), "+213550894348");
  assert.equal(normalizePhone("00213550894348"), "+213550894348");
  assert.equal(normalizePhone("025 58 12 34"), "+21325581234");
  for (const bad of ["12345", "0850894348", "055089434", "+33612345678"]) assert.equal(normalizePhone(bad), null, bad);
  assert.equal(displayPhone("+213550894348"), "0550 89 43 48");
});

test("slugs keep Arabic and drop accents", () => {
  assert.equal(slugify("Écran 24″ Réseau"), "ecran-24-reseau");
  assert.equal(slugify("طابعة حرارية"), "طابعة-حرارية");
  assert.equal(slugify("***"), "item");
});

test("CSV from Excel is read with quotes, semicolons and a BOM", () => {
  const rows = parseCsv('\uFEFFName;Price;Description\r\n"Écran ""Pro""";12 500;"ligne 1\nligne 2"\r\n;;\r\n');
  assert.deepEqual(rows, [{ name: 'Écran "Pro"', price: "12 500", description: "ligne 1\nligne 2" }]);
  assert.deepEqual(parseCsv("name,price\nA,10"), [{ name: "A", price: "10" }]);
  assert.deepEqual(parseCsv("name;price"), []);
});

test("French headers and Excel's Windows encoding are understood", () => {
  const latin1 = Uint8Array.from(Buffer.from("Désignation;Référence;Quantité\nÉcran;E-1;3\n", "latin1"));
  assert.deepEqual(parseCsv(decodeCsv(latin1)), [{ designation: "Écran", reference: "E-1", quantite: "3" }]);
  assert.equal(decodeCsv(new TextEncoder().encode("Écran طابعة")), "Écran طابعة");
});

test("CSV export neutralises spreadsheet formulas and keeps numbers", () => {
  const csv = toCsv(["a", "b"], [["=1+1", -12.5], ["x;y", null]]);
  assert.equal(csv, "\uFEFFa;b\r\n'=1+1;-12.5\r\n\"x;y\";\r\n");
});

test("specification lines need a label and a value", () => {
  assert.deepEqual(parseSpecs("RAM : 16 Go\nsans deux-points\n: vide\nÉcran: 14\" (16:10)"), [
    { label: "RAM", value: "16 Go" },
    { label: "Écran", value: '14" (16:10)' },
  ]);
});

test("availability and discounts", () => {
  assert.deepEqual([null, 0, 2, 9].map(availability), ["order", "out", "low", "in"]);
  assert.equal(discountPercent(75, 100), 25);
  assert.equal(discountPercent(100, 90), null);
});

test("ERP statuses are walked one step at a time", () => {
  assert.deepEqual(erpSteps("PENDING", "CONFIRMED"), ["CONFIRMED"]);
  assert.deepEqual(erpSteps("CONFIRMED", "DELIVERED"), ["PROCESSING", "SHIPPED", "DELIVERED"]);
  assert.deepEqual(erpSteps("PENDING", "CANCELLED"), ["CANCELLED"]);
  assert.deepEqual(erpSteps("CONFIRMED", "RETURNED"), ["PROCESSING", "SHIPPED", "RETURNED"]);
  assert.deepEqual(erpSteps("DELIVERED", "RETURNED"), ["RETURNED"]);
  assert.deepEqual(erpSteps("DELIVERED", "PENDING"), []);
  assert.deepEqual(erpSteps("CANCELLED", "CONFIRMED"), []);
  assert.deepEqual(erpSteps("SHIPPED", "SHIPPED"), []);
});

test("passwords are hashed with a salt and verified", async () => {
  const [a, b] = await Promise.all([hashPassword("correct horse battery"), hashPassword("correct horse battery")]);
  assert.notEqual(a, b);
  assert.equal(await verifyPassword("correct horse battery", a), true);
  assert.equal(await verifyPassword("wrong", a), false);
  assert.equal(await verifyPassword("x", "not-a-hash"), false);
});

test("stamp duty on cash payments follows the 2025 brackets", () => {
  const dz = (n: number) => n * 100;
  assert.deepEqual([300, 301, 30_000, 30_001, 50_000, 100_000, 100_001].map((n) => stampDuty(dz(n)) / 100), [0, 5, 300, 451.5, 750, 1500, 2002]);
});

test("document totals apply the discount per tax rate, then TVA and stamp duty", () => {
  const lines = [
    { quantity: 2, unitHtCents: 1_000_000, taxRate: 0.19 },
    { quantity: 1, unitHtCents: 500_000, taxRate: 0.09 },
  ];
  const t = computeTotals(lines, { discountPercent: 10, cashStamp: true });
  assert.deepEqual([t.grossCents, t.discountCents, t.htCents, t.taxCents, t.ttcCents, t.stampCents, t.netCents], [2_500_000, 250_000, 2_250_000, 382_500, 2_632_500, 26_400, 2_658_900]);
  assert.equal(computeTotals(lines, { vatExempt: true }).ttcCents, 2_500_000);
});

test("amounts are written in French words", () => {
  const words = [0, 21, 71, 80, 81, 99, 200, 201, 1000, 80_000, 200_000, 1_000_000].map(numberToWords);
  assert.deepEqual(words, ["zéro", "vingt et un", "soixante et onze", "quatre-vingts", "quatre-vingt-un", "quatre-vingt-dix-neuf", "deux cents", "deux cent un", "mille", "quatre-vingt mille", "deux cent mille", "un million"]);
  assert.equal(amountInWords(17_240_050), "Cent soixante-douze mille quatre cents dinars algériens et cinquante centimes");
  assert.equal(amountInWords(100_000_000), "Un million de dinars algériens");
});

test("Arabic words keep their spaces and read right to left in documents", async () => {
  const { visualOrder } = await import("../lib/documents/pdf");
  assert.deepEqual(visualOrder("مطعم الشرفة"), ["الشرفة", " ", "مطعم"]);
  assert.deepEqual(visualOrder("Client : مطعم الشرفة (Médéa)"), ["Client", " ", ":", " ", "الشرفة", " ", "مطعم", " ", "(Médéa)"]);
});

test("SATIM's answer counts as paid only for this order and amount", async () => {
  const { readAnswer } = await import("../lib/payments/satim");
  const expected = { orderNumber: "ABCDEFGH12", amountCents: 500_000 };
  const read = (raw: Record<string, unknown>) => readAnswer(raw, expected);
  const ok = { ErrorCode: "0", OrderStatus: 2, OrderNumber: "ABCDEFGH12", Amount: 500_000, params: { respCode: "00" } };
  assert.equal(read(ok).outcome, "paid");
  assert.equal(read({ ...ok, Amount: 100 }).outcome, "pending");
  assert.equal(read({ ...ok, OrderNumber: "SOMEONE" }).outcome, "pending");
  assert.deepEqual([read({ ...ok, OrderStatus: 3 }).outcome, read({ ...ok, OrderStatus: 3 }).rejected], ["cancelled", true]);
  assert.equal(read({ ErrorCode: "0", OrderStatus: 6, params: { respCode: "51" } }).outcome, "failed");
  assert.equal(read({ ErrorCode: "0", OrderStatus: 0 }).outcome, "pending");
  assert.equal(read({ ErrorCode: "2", ErrorMessage: "already confirmed" }).outcome, "pending");
  assert.equal(read({ ErrorCode: "6" }).outcome, "failed");
});

test("missing legal mentions are listed for the seller and a professional buyer", async () => {
  const { missingMentions } = await import("../lib/documents/compliance");
  const full = { name: "X", legalForm: "SPAS", activity: "Vente", address: "Médéa", rc: "1", nif: "2", nis: "3" };
  assert.deepEqual(missingMentions(full, { name: "Amine", address: "Alger" }, false), { seller: [], buyer: [] });
  assert.deepEqual(missingMentions({ ...full, nis: "" }, { name: "SARL Y" }, true), { seller: ["NIS"], buyer: ["forme juridique", "activité", "adresse", "RC", "NIF", "NIS"] });
});

test("statistics periods start on the first day of a month", async () => {
  const s = await import("../lib/stats/compute");
  assert.equal(s.monthsBefore("2026-01", 1), "2025-12");
  assert.deepEqual(["mois", "trimestre", "annee", "12m", "tout"].map((p) => s.periodStart(s.periodFrom(p), "2026-12-19")), ["2026-12-01", "2026-10-01", "2026-01-01", "2026-01-01", ""]);
  assert.equal(s.periodFrom("nonsense"), "12m");
  assert.equal(s.dayOf(new Date("2026-03-31T23:30:00Z")), "2026-04-01"); // Algiers is an hour ahead
});

test("statistics count money owed, quotes won and prospects converted", async () => {
  const s = await import("../lib/stats/compute");
  const doc = (kind: string, status: string, total: number, issued: string, extra: Record<string, unknown> = {}) =>
    ({ id: `${kind}-${issued}-${total}`, kind, status, number: "N", totalCents: total, createdAt: new Date(issued), respondedAt: null, validUntil: null, clientId: null, orderId: null, data: { issuedAt: issued, buyer: { name: "A" }, lines: [] }, ...extra }) as unknown as import("../lib/stats/compute").Doc;
  const tx = (direction: string, amountCents: number, occurredOn: string, orderId: string | null = null, status = "confirmed") =>
    ({ direction, amountCents, occurredOn, orderId, status, method: "cash", category: "sale", projectId: null }) as unknown as import("../lib/stats/compute").Tx;

  const money = s.moneyStats(
    [doc("invoice", "issued", 10_000, "2026-12-01", { orderId: "o1" }), doc("invoice", "issued", 5_000, "2026-08-01", { orderId: "o2" }), doc("invoice", "cancelled", 999, "2026-12-02")],
    [tx("in", 4_000, "2026-12-03", "o1"), tx("out", 1_500, "2026-12-04"), tx("in", 7_000, "2026-12-05", "o1", "cancelled")],
    "2026-12-19",
    "2026-01-01",
  );
  assert.deepEqual([money.billed, money.invoices, money.collected, money.spent, money.due, money.unpaid, money.oldest], [15_000, 2, 4_000, 1_500, 11_000, 2, 140]);
  assert.deepEqual(money.aging.map((a) => a.value), [6_000, 0, 0, 5_000]);
  assert.deepEqual([money.billedByMonth.at(-1), money.billedByMonth.at(-5)], [10_000, 5_000]);

  const quotes = s.quoteStats(
    [
      doc("quote", "accepted", 100, "2026-12-01", { respondedAt: new Date("2026-12-04T10:00:00Z") }),
      doc("quote", "declined", 200, "2026-12-02"),
      doc("quote", "sent", 300, "2026-11-01", { validUntil: "2026-11-15" }),
      doc("quote", "sent", 400, "2026-12-03", { validUntil: "2027-01-02" }),
      doc("quote", "draft", 500, "2026-12-03"),
    ],
    "2026-12-19",
    "",
  );
  assert.deepEqual([quotes.issued, quotes.accepted, quotes.declined, quotes.expired, quotes.pending, quotes.drafts, quotes.acceptance, quotes.pendingValue], [4, 1, 1, 1, 1, 1, 33, 400]);

  const lead = (status: string, valueCents: number) => ({ status, valueCents, createdAt: new Date("2026-12-01"), updatedAt: new Date("2026-12-01"), followUpOn: "2026-12-10", source: "website", type: "contact", needs: [], lostReason: "" }) as unknown as import("../lib/stats/compute").Lead;
  const leads = s.leadStats([lead("new", 100), lead("won", 200), lead("lost", 0), lead("lost", 0)], "2026-12-19", "");
  assert.deepEqual([leads.open, leads.pipeline, leads.conversion, leads.overdue, leads.unanswered], [1, 100, 33, 1, 1]);
  assert.deepEqual(s.tally([{ k: "b" }, { k: "a" }, { k: "b" }, { k: "" }], (r) => r.k), [{ label: "b", value: 2 }, { label: "a", value: 1 }]);
});
