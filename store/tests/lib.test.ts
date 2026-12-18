import assert from "node:assert/strict";
import { test } from "node:test";
import { decodeCsv, parseCsv, toCsv } from "../lib/csv";
import { erpSteps } from "../lib/erp";
import { parseSpecs } from "../lib/forms";
import { formatDZD, htFromTtc, parseDZD, ttcFromHt } from "../lib/money";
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
  assert.match(formatDZD(1_250_000, "fr"), /^12.500 DA$/u);
  assert.equal(formatDZD(1_250_000, "en"), "DZD 12,500");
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
