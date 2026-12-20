import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { orders } from "../db/schema";
import { formatDate } from "../forms";
import { readImage } from "../media";
import { formatDZD } from "../money";
import { MIN_CENTS, amountDue, payableInvoice, paymentsEnabled } from "../payments/service";
import { storeUrl } from "../site";
import { getSettings } from "../settings";
import { fingerprint } from "./sign";
import { legalLine } from "./legal";
import type { Document } from "./store";
import type { Seller } from "./types";
import { DOCUMENT_TITLE, documentUrl } from "./titles";
import { amountInWords } from "./words";

export const INK = "#0b0b0e";
export const ACCENT = "#f55e11";
export const MUTED = "#6b6b72";
export const RULE = "#dddde0";
export const MARGIN = 40;
export const PAGE_WIDTH = 595.28;
export const PAGE_HEIGHT = 841.89;
export const WIDTH = PAGE_WIDTH - 2 * MARGIN;
const BOTTOM = PAGE_HEIGHT - MARGIN - 96; // the footer with the QR code sits below

const file = (name: string) => path.join(process.cwd(), "node_modules/@fontsource/rubik/files", name);
export const FONTS = {
  regular: file("rubik-latin-400-normal.woff"),
  bold: file("rubik-latin-700-normal.woff"),
  arabic: file("rubik-arabic-400-normal.woff"),
  arabicBold: file("rubik-arabic-700-normal.woff"),
};

const ARABIC_LETTERS = "\\u0600-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF";
const ARABIC = new RegExp(`[${ARABIC_LETTERS}]`);
const TOKENS = new RegExp(`[${ARABIC_LETTERS}]+|\\s+|[^${ARABIC_LETTERS}\\s]+`, "g");
// Characters the number formatter and product names use that the font subset lacks.
const clean = (text: string) => text.replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-").replace(/\u2033/g, '"').replace(/\u2032/g, "'").replace(/\u2264/g, "<=").replace(/\u2265/g, ">=").replace(/\u2192/g, "->");

/**
 * The pieces of a line in the order they are drawn, left to right. Words are placed one by one (the
 * Arabic font has no space), so a run of Arabic words is reversed, and a line starting in Arabic is
 * laid out right to left.
 */
export function visualOrder(line: string): string[] {
  const tokens = line.match(TOKENS) ?? [];
  const groups: { arabic: boolean; parts: string[] }[] = [];
  tokens.forEach((token, i) => {
    const arabic = ARABIC.test(token) || (/^\s+$/.test(token) && !!groups.at(-1)?.arabic && ARABIC.test(tokens[i + 1] ?? ""));
    const last = groups.at(-1);
    if (last && last.arabic === arabic) last.parts.push(token);
    else groups.push({ arabic, parts: [token] });
  });
  if (tokens.length && ARABIC.test(tokens.find((t) => !/^\s+$/.test(t)) ?? "")) groups.reverse();
  return groups.flatMap((g) => (g.arabic ? [...g.parts].reverse() : g.parts));
}

type Style = { size?: number; bold?: boolean; color?: string; align?: "left" | "right" | "center"; lineGap?: number };

/** Text with its own line breaking, so Arabic names print correctly beside French. */
export class Writer {
  constructor(readonly pdf: PDFKit.PDFDocument) {}

  private font(run: string, bold: boolean) {
    return this.pdf.font(ARABIC.test(run) ? (bold ? "arabicBold" : "arabic") : bold ? "bold" : "regular");
  }


  // Without Latin ligatures, so that "fi" copies out of the PDF as two letters. Text must be
  // measured the same way it is drawn, or the next word crowds it.
  private options(run: string) {
    return ARABIC.test(run) ? { lineBreak: false } : ({ lineBreak: false, features: { liga: false } } as unknown as PDFKit.Mixins.TextOptions);
  }

  width(line: string, style: Style) {
    this.pdf.fontSize(style.size ?? 9);
    return visualOrder(line).reduce((sum, run) => sum + this.font(run, !!style.bold).widthOfString(run, this.options(run)), 0);
  }

  wrap(text: string, width: number, style: Style): string[] {
    const lines: string[] = [];
    for (const paragraph of clean(text).split("\n")) {
      let line = "";
      // A space between two digits separates thousands: never break there.
      for (const word of paragraph.split(/(?<!\d)\s+|\s+(?!\d)/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word;
        if (this.width(next, style) <= width || !line) line = next;
        else {
          lines.push(line);
          line = word;
        }
      }
      lines.push(line);
    }
    return lines;
  }

  height(text: string, width: number, style: Style = {}) {
    return this.wrap(text, width, style).length * ((style.size ?? 9) * 1.35 + (style.lineGap ?? 0));
  }

  /** Writes wrapped text at (x, y) and returns the y below it. */
  text(text: string, x: number, y: number, width: number, style: Style = {}): number {
    const size = style.size ?? 9;
    for (const line of this.wrap(text, width, style)) {
      const length = this.width(line, style);
      let at = style.align === "right" ? x + width - length : style.align === "center" ? x + (width - length) / 2 : x;
      for (const run of visualOrder(line)) {
        this.font(run, !!style.bold).fontSize(size).fillColor(style.color ?? INK).text(run, at, y, this.options(run));
        at += this.pdf.widthOfString(run, this.options(run));
      }
      y += size * 1.35 + (style.lineGap ?? 0);
    }
    return y;
  }
}

export const money = (cents: number) => clean(formatDZD(cents));

const PHRASE: Partial<Record<Document["kind"], string>> = {
  quote: "Arrêté le présent devis à la somme de :",
  purchase_order: "Arrêté le présent bon de commande à la somme de :",
  invoice: "Arrêtée la présente facture à la somme de :",
  credit_note: "Arrêté le présent avoir à la somme de :",
};

export const registry = (p: { rc?: string; nif?: string; nis?: string; ai?: string }) =>
  [p.rc && `RC : ${p.rc}`, p.nif && `NIF : ${p.nif}`, p.nis && `NIS : ${p.nis}`, p.ai && `AI : ${p.ai}`].filter(Boolean).join(" · ");

/**
 * The top of a printed document: the company and the title, then the company's registry numbers and
 * contacts in two aligned columns between rules. Returns the y below it.
 */
export function drawLetterhead(w: Writer, seller: Seller, title: string, number: string): number {
  const pdf = w.pdf;
  const rule = (at: number) => pdf.moveTo(MARGIN, at).lineTo(MARGIN + WIDTH, at).strokeColor(RULE).lineWidth(0.8).stroke();
  pdf.image(path.join(process.cwd(), "public/brand/osafcom-wordmark.png"), MARGIN, MARGIN, { width: 128 });
  let left = w.text(seller.name, MARGIN, MARGIN + 30, 290, { size: 11, bold: true });
  for (const line of [legalLine(seller).replace(/ \([A-Z]+\)/, ""), seller.activity]) {
    if (line) left = w.text(line, MARGIN, left + 1, 290, { size: 8, color: MUTED });
  }
  let right = w.text(title, MARGIN + 300, MARGIN - 3, WIDTH - 300, { size: 18, bold: true, align: "right" });
  right = w.text(`N° ${number}`, MARGIN + 300, right + 3, WIDTH - 300, { size: 11.5, bold: true, color: ACCENT, align: "right" });

  const top = Math.max(left, right) + 10;
  rule(top);
  const column = (rows: [string, string | undefined][], x: number, labelWidth: number, width: number) => {
    let at = top + 9;
    for (const [label, value] of rows) {
      if (!value) continue;
      w.text(label, x, at + 0.8, labelWidth, { size: 7.5, color: MUTED });
      at = w.text(value, x + labelWidth, at, width - labelWidth, { size: 8.5 }) + 2;
    }
    return at;
  };
  const numbers = column(
    [["RC", seller.rc], ["NIF", seller.nif], ["NIS", seller.nis], ["AI", seller.ai], ["Label Startup", seller.startupLabel]],
    MARGIN, 62, 190,
  );
  const contacts = column(
    [
      ["Adresse", seller.address],
      ["BP", seller.bp],
      ["Tél.", [seller.phone, seller.fax && `Fax ${seller.fax}`].filter(Boolean).join(" · ")],
      ["E-mail", [seller.email, seller.website?.replace(/^https?:\/\//, "")].filter(Boolean).join(" · ")],
      ["RIB", seller.rib && [seller.bankName, seller.rib, seller.accountHolder && `(${seller.accountHolder})`].filter(Boolean).join(" ")],
      ["CCP", seller.ccp],
    ],
    MARGIN + 200, 44, WIDTH - 200,
  );
  const bottom = Math.max(numbers, contacts) + 6;
  rule(bottom);
  return bottom;
}

/**
 * The document on A4. Over several pages, each one repeats who issued it and its number, the table's
 * head, and carries the running total from one page to the next ("À reporter" / "Report"). The
 * totals, the amount in words and the stamp appear once, at the end.
 */
export async function renderPdf(doc: Document): Promise<Buffer> {
  const store = await getSettings();
  const seal = store.sealImage ? await readImage(store.sealImage) : null;
  const { data } = doc;
  const priced = doc.kind !== "request" && doc.kind !== "delivery_note";
  const url = documentUrl(doc.token);
  const qr = await QRCode.toBuffer(url, { margin: 0, width: 300, color: { dark: INK, light: "#ffffff" } });
  const logo = path.join(process.cwd(), "public/brand/osafcom-wordmark.png");
  // An unpaid invoice carries a second QR code, to pay it by card — not a public contract's,
  // which the treasury pays by mandate.
  const [order] = doc.orderId ? await db.select({ marketId: orders.marketId }).from(orders).where(eq(orders.id, doc.orderId)) : [];
  const payable = !order?.marketId && paymentsEnabled() && payableInvoice(doc) && (await amountDue(doc.orderId!, doc.id)) >= MIN_CENTS;
  const payUrl = `${storeUrl()}/fr/d/${doc.token}/payer`;
  const payQr = payable ? await QRCode.toBuffer(payUrl, { margin: 0, width: 300, color: { dark: INK, light: "#ffffff" } }) : null;
  const title = DOCUMENT_TITLE[doc.kind].toUpperCase();

  const pdf = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, info: { Title: `${DOCUMENT_TITLE[doc.kind]} ${doc.number}`, Author: data.seller.name } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  for (const [name, source] of Object.entries(FONTS)) pdf.registerFont(name, source);
  const w = new Writer(pdf);

  // First page: the letterhead, then the document's date and references beside the buyer.
  const boxY = drawLetterhead(w, data.seller, title, doc.number) + 12;
  const half = (WIDTH - 14) / 2;
  const facts: [string, string][] = [
    ["Date", formatDate(data.issuedAt)],
    ["Valable jusqu’au", data.validUntil && doc.kind === "quote" ? formatDate(data.validUntil) : ""],
    ...(data.references ?? []).map((ref): [string, string] => [ref.label, ref.number]),
  ];
  let meta = boxY + 9;
  for (const [label, value] of facts) {
    if (!value) continue;
    w.text(label, MARGIN, meta + 0.8, 92, { size: 8, color: MUTED });
    meta = w.text(value, MARGIN + 94, meta, half - 94, { size: 9 }) + 3;
  }

  const buyer = data.buyer;
  const buyerLines: [string, Style?][] = [
    [buyer.name, { bold: true, size: 10.5 }],
    [legalLine(buyer), { color: MUTED }],
    [buyer.activity ? `Activité : ${buyer.activity}` : "", { color: MUTED }],
    [buyer.contactName ? `À l’attention de ${buyer.contactName}` : ""],
    [buyer.address ?? ""],
    [[buyer.phone && `Tél : ${buyer.phone}`, buyer.fax && `Fax : ${buyer.fax}`].filter(Boolean).join(" · ")],
    [buyer.email ?? ""],
    [registry(buyer), { size: 8 }],
  ];
  const boxX = MARGIN + half + 14;
  let at = w.text(doc.kind === "request" ? "DEMANDEUR" : "ACHETEUR", boxX + 12, boxY + 9, half - 24, { size: 7.5, bold: true, color: MUTED });
  for (const [line, style] of buyerLines) if (line) at = w.text(line, boxX + 12, at + 1.5, half - 24, style);
  pdf.roundedRect(boxX, boxY, half, at + 9 - boxY, 6).strokeColor(RULE).lineWidth(0.8).stroke();
  let y = Math.max(meta, at + 9) + 14;

  // Lines
  const columns = priced
    ? [
        { title: "Désignation", width: 235 },
        { title: "Qté", width: 35, align: "right" as const },
        { title: "Unité", width: 45 },
        { title: "PU HT", width: 80, align: "right" as const },
        { title: "TVA", width: 35, align: "right" as const },
        { title: "Total HT", width: WIDTH - 430, align: "right" as const },
      ]
    : [
        { title: "Désignation", width: WIDTH - 140 },
        { title: "Qté", width: 60, align: "right" as const },
        { title: "Unité", width: 80 },
      ];
  const header = () => {
    pdf.rect(MARGIN, y, WIDTH, 20).fill("#f1f1ee");
    let x = MARGIN;
    for (const c of columns) {
      w.text(c.title, x + 5, y + 6, c.width - 10, { size: 7.5, bold: true, color: MUTED, align: c.align });
      x += c.width;
    }
    y += 20;
  };
  const newPage = () => {
    pdf.addPage();
    pdf.image(logo, MARGIN, MARGIN, { width: 80 });
    w.text(`${title} N° ${doc.number} (suite)`, MARGIN + 150, MARGIN - 2, WIDTH - 150, { size: 11, bold: true, align: "right" });
    w.text(`${formatDate(data.issuedAt)} · ${data.buyer.name}`, MARGIN + 150, MARGIN + 14, WIDTH - 150, { color: MUTED, align: "right" });
    y = MARGIN + 40;
  };
  let carried = 0; // HT of the lines written so far
  const carry = (label: string) => {
    if (!priced) return;
    pdf.rect(MARGIN, y, WIDTH, 17).fill("#f7f7f5");
    w.text(label, MARGIN + 5, y + 4, WIDTH - 150, { bold: true, size: 8.5 });
    w.text(money(carried), MARGIN + WIDTH - 140, y + 4, 135, { bold: true, size: 8.5, align: "right" });
    y += 17;
  };
  const reserve = priced ? 17 : 0; // room for "À reporter"

  const nextPage = () => {
    carry("À reporter (total HT)");
    newPage();
    header();
    carry("Report (total HT)");
  };
  if (data.lines.length) header();
  for (const line of data.lines) {
    const detail = [line.description, line.warrantyMonths ? `Garantie ${line.warrantyMonths} mois` : "", line.serials?.length ? `N° de série : ${line.serials.join(", ")}` : ""]
      .filter(Boolean)
      .join("\n");
    const cells = priced
      ? [line.name, String(line.quantity), line.unit, money(line.unitHtCents), line.taxRate ? `${Math.round(line.taxRate * 100)} %` : "—", money(line.quantity * line.unitHtCents)]
      : [line.name, String(line.quantity), line.unit];
    // A short description stays under its name; a long one (a tender's specification) runs
    // under the whole row, over as many pages as it takes.
    const long = !!detail && w.height(detail, columns[0].width - 10, { size: 7.5 }) > 150;
    const nameHeight = w.height(cells[0], columns[0].width - 10);
    const height = Math.max(nameHeight + (detail && !long ? w.height(detail, columns[0].width - 10, { size: 7.5 }) : 0), 13) + 10;
    if (y + height + (long ? 40 : 0) > BOTTOM - reserve) nextPage();
    let x = MARGIN;
    cells.forEach((cell, i) => {
      const bottom = w.text(cell, x + 5, y + 5, columns[i].width - 10, { align: columns[i].align, bold: (priced && i === 5) || (long && i === 0) });
      if (i === 0 && detail && !long) w.text(detail, x + 5, bottom, columns[i].width - 10, { size: 7.5, color: MUTED });
      x += columns[i].width;
    });
    y += height;
    carried += line.quantity * line.unitHtCents;
    if (long) {
      y -= 4;
      for (const row of w.wrap(detail, WIDTH - 16, { size: 7.5 })) {
        if (y + 11 > BOTTOM - reserve) nextPage();
        y = w.text(row, MARGIN + 8, y, WIDTH - 10, { size: 7.5 });
      }
      y += 6;
    }
    pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).lineWidth(0.6).stroke();
  }

  // Totals, on one page with the amount in words
  if (priced) {
    const t = data.totals;
    const rows: [string, number, boolean?][] = [
      ...(t.discountCents ? ([["Total HT brut", t.grossCents], [`Remise ${data.discountPercent} %`, -t.discountCents]] as [string, number][]) : []),
      ["Total HT", t.htCents],
      ...t.taxes.map((tax) => [`TVA ${Math.round(tax.rate * 100)} %`, tax.taxCents] as [string, number]),
      ["Total TTC", t.ttcCents],
      ...(t.stampCents ? ([["Droit de timbre", t.stampCents]] as [string, number][]) : []),
      ["Net à payer", t.netCents, true],
    ];
    if (y + rows.length * 15 + 80 > BOTTOM) {
      carry("À reporter (total HT)");
      newPage();
      carry("Report (total HT)");
    }
    y += 10;
    const totalsTop = y;
    for (const [label, value, strong] of rows) {
      if (strong) pdf.rect(MARGIN + WIDTH - 230, y - 3, 230, 21).fill("#fdeee6");
      w.text(label, MARGIN + WIDTH - 224, y + (strong ? 2 : 0), 110, { bold: strong, size: strong ? 11 : 9 });
      w.text(money(value), MARGIN + WIDTH - 116, y + (strong ? 2 : 0), 110, { bold: strong, size: strong ? 11 : 9, align: "right" });
      y += strong ? 24 : 15;
    }
    if (payQr) {
      // Beside the totals, where the page is empty.
      pdf.image(payQr, MARGIN, totalsTop, { width: 72 });
      let at = w.text("Payer en ligne", MARGIN + 82, totalsTop + 6, WIDTH - 82 - 240, { bold: true, size: 10.5 });
      at = w.text("Scannez pour payer par carte CIB ou Edahabia, sur la page sécurisée de la SATIM.", MARGIN + 82, at + 2, WIDTH - 82 - 240, { size: 8, color: MUTED });
      pdf.link(MARGIN, totalsTop, WIDTH - 240, Math.max(72, at - totalsTop), payUrl);
      y = Math.max(y, totalsTop + 76);
    }
    if (data.vatExempt) y = w.text("TVA non applicable (régime de l’impôt forfaitaire unique).", MARGIN, y + 2, WIDTH, { size: 8, color: MUTED });
    y = w.text(PHRASE[doc.kind] ?? "", MARGIN, y + 8, WIDTH, { color: MUTED });
    y = w.text(`${amountInWords(t.netCents)}${data.vatExempt ? "" : " toutes taxes comprises"}.`, MARGIN, y, WIDTH, { bold: true });
  }

  // Signature and stamp (article 4). An empty "stamp here" label alone is not worth a second page,
  // unless the document is one the law wants stamped.
  const legal = doc.kind === "invoice" || doc.kind === "credit_note" || doc.kind === "delivery_note";
  const room = doc.kind === "delivery_note" ? 88 : seal ? 78 : 50;
  const signature = () => {
    w.text("Cachet et signature du vendeur", MARGIN + half + 14, y, half, { size: 8, bold: true, color: MUTED, align: "right" });
    if (seal) pdf.image(seal, MARGIN + WIDTH - 130, y + 12, { fit: [130, 64], align: "right" });
  };
  // On a priced document the signature sits beside the terms, so it rarely needs a page of its own.
  const beside = priced && doc.kind !== "request" && (!!seal || legal);
  const termsWidth = beside ? WIDTH - 180 : WIDTH;
  let signedTo = 0; // where the signature ends, on the page it is on
  let signedPage = 0;
  if (beside) {
    if (y + 10 + room > BOTTOM) newPage();
    y += 10;
    signature();
    signedTo = y + room;
    signedPage = pdf.bufferedPageRange().count;
    y -= 10;
  }

  // Terms
  const sections: [string, string][] = [
    ["Votre besoin", data.message ?? ""],
    ["Mode de paiement", data.paymentMethod ?? ""],
    ["Date de règlement", data.paymentDate ? formatDate(data.paymentDate) : ""],
    ["Conditions de paiement", doc.kind === "delivery_note" ? "" : (data.paymentTerms ?? "")],
    ["Livraison", doc.kind === "quote" || doc.kind === "purchase_order" ? (data.deliveryTerms ?? "") : ""],
    [
      "Adresse de livraison",
      data.delivery ? [data.delivery.address, data.delivery.driverName && `Livreur : ${data.delivery.driverName}`, data.delivery.driverId && `Pièce d’identité : ${data.delivery.driverId}`, data.delivery.vehicle && `Véhicule : ${data.delivery.vehicle}`].filter(Boolean).join("\n") : "",
    ],
    ["Observations", data.notes ?? ""],
  ];
  for (const [heading, body] of sections) {
    if (!body) continue;
    if (y + 30 > BOTTOM) newPage();
    y = w.text(heading, MARGIN, y + 10, termsWidth, { size: 8, bold: true, color: MUTED });
    for (const line of w.wrap(body, termsWidth, {})) {
      if (y + 13 > BOTTOM) newPage();
      y = w.text(line, MARGIN, y, termsWidth);
    }
  }
  if (signedPage === pdf.bufferedPageRange().count) y = Math.max(y, signedTo);

  const fits = y + room <= BOTTOM;
  if (!beside && doc.kind !== "request" && (fits || seal || legal)) {
    if (!fits) newPage();
    y += 10;
    if (doc.kind === "delivery_note") {
      w.text("Réception par le client (nom, date, signature)", MARGIN, y, half, { size: 8, bold: true, color: MUTED });
      pdf.roundedRect(MARGIN, y + 14, half, 62, 6).strokeColor(RULE).stroke();
    }
    signature();
  }

  // On every page: its number. After the first, which carries the letterhead: the company's identity
  // again. On the last: the QR code.
  const { seller } = data;
  const identity = [
    seller.name,
    seller.capital && `Capital ${seller.capital}`,
    seller.startupLabel && `Label Startup ${seller.startupLabel}`,
    [seller.address, seller.bp && `BP ${seller.bp}`].filter(Boolean).join(", "),
    registry(seller),
    seller.rib && `RIB ${[seller.bankName, seller.rib].filter(Boolean).join(" ")}`,
    seller.phone && `Tél ${seller.phone}`,
    seller.fax && `Fax ${seller.fax}`,
    seller.email,
    seller.website?.replace(/^https?:\/\//, ""),
  ]
    .filter(Boolean)
    .join(" · ");
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    const last = i === range.start + range.count - 1;
    // The footer's line sits above the QR block on the last page, and just above the page number on the others.
    const top = PAGE_HEIGHT - MARGIN - (last ? 78 : 14);
    pdf.moveTo(MARGIN, top).lineTo(MARGIN + WIDTH, top).strokeColor(RULE).lineWidth(0.8).stroke();
    if (last) {
      pdf.image(qr, MARGIN, top + 8, { width: 68 });
      let at = w.text(doc.kind === "quote" ? "Scannez pour vérifier ce devis et l’accepter en ligne" : "Scannez pour vérifier l’authenticité de ce document", MARGIN + 80, top + 10, 300, { bold: true });
      at = w.text(`Signé électroniquement par ${data.seller.name} · empreinte ${fingerprint(doc.signature)}`, MARGIN + 80, at + 2, 330, { size: 7.5, color: MUTED });
      w.text(url, MARGIN + 80, at + 2, 330, { size: 7, color: MUTED });
    }
    w.text(`${doc.number} · page ${i - range.start + 1}/${range.count}`, MARGIN + WIDTH - 150, PAGE_HEIGHT - MARGIN - 8, 150, { size: 7.5, color: MUTED, align: "right" });
    if (i > range.start) w.text(identity, MARGIN, PAGE_HEIGHT - MARGIN + 2, WIDTH, { size: 6, color: MUTED, align: "center" });
    if (doc.status === "cancelled") {
      // The decree's wording for an invoice (article 10), written across the page.
      pdf.save().rotate(-45, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] }).opacity(0.16);
      w.text(doc.kind === "invoice" ? "FACTURE ANNULÉE" : "ANNULÉ", -100, PAGE_HEIGHT / 2 - 40, PAGE_WIDTH + 200, { size: 70, bold: true, color: "#b3152f", align: "center" });
      pdf.restore();
    }
  }
  pdf.end();
  return done;
}
