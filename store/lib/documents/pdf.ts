import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { formatDate } from "../forms";
import { readImage } from "../media";
import { formatDZD } from "../money";
import { getSettings } from "../settings";
import { fingerprint } from "./sign";
import type { Document } from "./store";
import { DOCUMENT_TITLE, documentUrl } from "./titles";
import { amountInWords } from "./words";

const INK = "#0b0b0e";
const ACCENT = "#f55e11";
const MUTED = "#6b6b72";
const RULE = "#dddde0";
const MARGIN = 40;
const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const WIDTH = PAGE_WIDTH - 2 * MARGIN;
const BOTTOM = PAGE_HEIGHT - MARGIN - 96; // the footer with the QR code sits below

const file = (name: string) => path.join(process.cwd(), "node_modules/@fontsource/rubik/files", name);
const FONTS = {
  regular: file("rubik-latin-400-normal.woff"),
  bold: file("rubik-latin-700-normal.woff"),
  arabic: file("rubik-arabic-400-normal.woff"),
  arabicBold: file("rubik-arabic-700-normal.woff"),
};

const ARABIC_LETTERS = "\\u0600-\\u06FF\\u0750-\\u077F\\uFB50-\\uFDFF\\uFE70-\\uFEFF";
const ARABIC = new RegExp(`[${ARABIC_LETTERS}]`);
const TOKENS = new RegExp(`[${ARABIC_LETTERS}]+|\\s+|[^${ARABIC_LETTERS}\\s]+`, "g");
// Characters the number formatter and product names use that the font subset lacks.
const clean = (text: string) => text.replace(/[\u00a0\u202f]/g, " ").replace(/\u2212/g, "-").replace(/\u2033/g, '"').replace(/\u2032/g, "'").replace(/\u2264/g, "<=").replace(/\u2265/g, ">=");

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
class Writer {
  constructor(readonly pdf: PDFKit.PDFDocument) {}

  private font(run: string, bold: boolean) {
    return this.pdf.font(ARABIC.test(run) ? (bold ? "arabicBold" : "arabic") : bold ? "bold" : "regular");
  }


  width(line: string, style: Style) {
    this.pdf.fontSize(style.size ?? 9);
    return visualOrder(line).reduce((sum, run) => sum + this.font(run, !!style.bold).widthOfString(run), 0);
  }

  wrap(text: string, width: number, style: Style): string[] {
    const lines: string[] = [];
    for (const paragraph of clean(text).split("\n")) {
      let line = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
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
        // No Latin ligatures, so that "fi" copies out of the PDF as two letters.
        const options = ARABIC.test(run) ? { lineBreak: false } : ({ lineBreak: false, features: { liga: false } } as unknown as PDFKit.Mixins.TextOptions);
        this.font(run, !!style.bold).fontSize(size).fillColor(style.color ?? INK).text(run, at, y, options);
        at += this.pdf.widthOfString(run);
      }
      y += size * 1.35 + (style.lineGap ?? 0);
    }
    return y;
  }
}

const money = (cents: number) => clean(formatDZD(cents));

const PHRASE: Partial<Record<Document["kind"], string>> = {
  quote: "Arrêté le présent devis à la somme de :",
  purchase_order: "Arrêté le présent bon de commande à la somme de :",
  invoice: "Arrêtée la présente facture à la somme de :",
  credit_note: "Arrêté le présent avoir à la somme de :",
};

export async function renderPdf(doc: Document): Promise<Buffer> {
  const store = await getSettings();
  const seal = store.sealImage ? await readImage(store.sealImage) : null;
  const { data } = doc;
  const priced = doc.kind !== "request" && doc.kind !== "delivery_note";
  const url = documentUrl(doc.token);
  const qr = await QRCode.toBuffer(url, { margin: 0, width: 300, color: { dark: INK, light: "#ffffff" } });

  const pdf = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, info: { Title: `${DOCUMENT_TITLE[doc.kind]} ${doc.number}`, Author: data.seller.name } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  for (const [name, source] of Object.entries(FONTS)) pdf.registerFont(name, source);
  const w = new Writer(pdf);

  // Header
  pdf.image(path.join(process.cwd(), "public/brand/osafcom-wordmark.png"), MARGIN, MARGIN, { width: 130 });
  let right = w.text(DOCUMENT_TITLE[doc.kind].toUpperCase(), MARGIN + 250, MARGIN - 2, WIDTH - 250, { size: 18, bold: true, align: "right" });
  right = w.text(`N° ${doc.number}`, MARGIN + 250, right + 2, WIDTH - 250, { size: 11, bold: true, color: ACCENT, align: "right" });
  right = w.text(`Date : ${formatDate(data.issuedAt)}`, MARGIN + 250, right + 2, WIDTH - 250, { align: "right", color: MUTED });
  if (data.validUntil && doc.kind === "quote") right = w.text(`Valable jusqu’au ${formatDate(data.validUntil)}`, MARGIN + 250, right, WIDTH - 250, { align: "right", color: MUTED });
  for (const ref of data.references ?? []) right = w.text(`${ref.label} : ${ref.number}`, MARGIN + 250, right, WIDTH - 250, { align: "right", color: MUTED });

  // Seller and client
  const boxY = Math.max(right + 14, MARGIN + 70);
  const half = (WIDTH - 14) / 2;
  const party = (title: string, lines: [string, Style?][], x: number) => {
    let y = w.text(title, x + 10, boxY + 9, half - 20, { size: 7.5, bold: true, color: MUTED });
    for (const [line, style] of lines) if (line) y = w.text(line, x + 10, y + 1, half - 20, style);
    return y + 8;
  };
  const identity = (p: typeof data.buyer) => [p.rc && `RC : ${p.rc}`, p.nif && `NIF : ${p.nif}`, p.nis && `NIS : ${p.nis}`, p.ai && `AI : ${p.ai}`].filter(Boolean).join(" · ");
  const partyLines = (p: typeof data.seller): [string, Style?][] => [
    [p.name, { bold: true, size: 10.5 }],
    [[p.legalForm, p.capital && `capital ${p.capital}`].filter(Boolean).join(" au "), { color: MUTED }],
    [p.activity ?? "", { color: MUTED }],
    [p.contactName ? `À l’attention de ${p.contactName}` : ""],
    [p.address ?? ""],
    [[p.phone, p.email].filter(Boolean).join(" · ")],
    [identity(p), { color: MUTED, size: 8 }],
  ];
  const left = party("ÉMETTEUR", partyLines(data.seller), MARGIN);
  const rightBox = party(doc.kind === "request" ? "DEMANDEUR" : "CLIENT", partyLines(data.buyer), MARGIN + half + 14);
  const boxHeight = Math.max(left, rightBox) - boxY;
  pdf.roundedRect(MARGIN, boxY, half, boxHeight, 6).strokeColor(RULE).stroke();
  pdf.roundedRect(MARGIN + half + 14, boxY, half, boxHeight, 6).strokeColor(RULE).stroke();
  let y = boxY + boxHeight + 16;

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
    y = MARGIN;
  };
  if (data.lines.length) header();
  for (const line of data.lines) {
    const detail = [line.description, line.warrantyMonths ? `Garantie ${line.warrantyMonths} mois` : "", line.serials?.length ? `N° de série : ${line.serials.join(", ")}` : ""]
      .filter(Boolean)
      .join("\n");
    const cells = priced
      ? [line.name, String(line.quantity), line.unit, money(line.unitHtCents), line.taxRate ? `${Math.round(line.taxRate * 100)} %` : "—", money(line.quantity * line.unitHtCents)]
      : [line.name, String(line.quantity), line.unit];
    const height = Math.max(w.height(cells[0], columns[0].width - 10) + (detail ? w.height(detail, columns[0].width - 10, { size: 7.5 }) : 0), 13) + 10;
    if (y + height > BOTTOM) {
      newPage();
      header();
    }
    let x = MARGIN;
    cells.forEach((cell, i) => {
      const bottom = w.text(cell, x + 5, y + 5, columns[i].width - 10, { align: columns[i].align, bold: priced && i === 5 });
      if (i === 0 && detail) w.text(detail, x + 5, bottom, columns[i].width - 10, { size: 7.5, color: MUTED });
      x += columns[i].width;
    });
    y += height;
    pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).lineWidth(0.6).stroke();
  }

  // Totals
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
    if (y + rows.length * 16 + 50 > BOTTOM) newPage();
    y += 10;
    for (const [label, value, strong] of rows) {
      if (strong) pdf.rect(MARGIN + WIDTH - 230, y - 3, 230, 21).fill("#fdeee6");
      w.text(label, MARGIN + WIDTH - 224, y + (strong ? 2 : 0), 110, { bold: strong, size: strong ? 11 : 9 });
      w.text(money(value), MARGIN + WIDTH - 116, y + (strong ? 2 : 0), 110, { bold: strong, size: strong ? 11 : 9, align: "right" });
      y += strong ? 24 : 15;
    }
    if (data.vatExempt) y = w.text("TVA non applicable (régime de l’impôt forfaitaire unique).", MARGIN, y + 2, WIDTH, { size: 8, color: MUTED });
    y = w.text(PHRASE[doc.kind] ?? "", MARGIN, y + 8, WIDTH, { color: MUTED });
    y = w.text(`${amountInWords(t.netCents)}${data.vatExempt ? "" : " toutes taxes comprises"}.`, MARGIN, y, WIDTH, { bold: true });
  }

  // Terms
  const sections: [string, string][] = [
    ["Votre besoin", data.message ?? ""],
    ["Mode de paiement", data.paymentMethod ?? ""],
    ["Conditions de paiement", doc.kind === "delivery_note" ? "" : (data.paymentTerms ?? "")],
    ["Livraison", doc.kind === "quote" || doc.kind === "purchase_order" ? (data.deliveryTerms ?? "") : ""],
    [
      "Adresse de livraison",
      data.delivery ? [data.delivery.address, data.delivery.driverName && `Livreur : ${data.delivery.driverName}`, data.delivery.driverId && `Pièce d’identité : ${data.delivery.driverId}`, data.delivery.vehicle && `Véhicule : ${data.delivery.vehicle}`].filter(Boolean).join("\n") : "",
    ],
    ["Coordonnées bancaires", doc.kind === "quote" || doc.kind === "invoice" ? [data.seller.bankName, data.seller.rib && `RIB ${data.seller.rib}`, data.seller.ccp && `CCP ${data.seller.ccp}`, data.seller.accountHolder].filter(Boolean).join(" · ") : ""],
    ["Observations", data.notes ?? ""],
  ];
  for (const [title, body] of sections) {
    if (!body) continue;
    if (y + 30 > BOTTOM) newPage();
    y = w.text(title, MARGIN, y + 10, WIDTH, { size: 8, bold: true, color: MUTED });
    for (const line of w.wrap(body, WIDTH, {})) {
      if (y + 13 > BOTTOM) newPage();
      y = w.text(line, MARGIN, y, WIDTH);
    }
  }

  // Signatures. An empty "stamp here" label alone is not worth a second page.
  const room = doc.kind === "delivery_note" ? 88 : seal ? 78 : 22;
  const fits = y + room <= BOTTOM;
  if (doc.kind !== "request" && (fits || seal || doc.kind === "delivery_note")) {
    if (!fits) newPage();
    y += 10;
    if (doc.kind === "delivery_note") {
      w.text("Réception par le client (nom, date, signature)", MARGIN, y, half, { size: 8, bold: true, color: MUTED });
      pdf.roundedRect(MARGIN, y + 14, half, 62, 6).strokeColor(RULE).stroke();
    }
    w.text("Cachet et signature", MARGIN + half + 14, y, half, { size: 8, bold: true, color: MUTED, align: "right" });
    if (seal) pdf.image(seal, MARGIN + WIDTH - 130, y + 12, { fit: [130, 64], align: "right" });
  }

  // Footer on every page; the QR code and signature on the last one
  const range = pdf.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    pdf.switchToPage(i);
    const top = PAGE_HEIGHT - MARGIN - 78;
    pdf.moveTo(MARGIN, top).lineTo(MARGIN + WIDTH, top).strokeColor(RULE).lineWidth(0.8).stroke();
    const last = i === range.start + range.count - 1;
    if (last) {
      pdf.image(qr, MARGIN, top + 8, { width: 68 });
      let at = w.text(doc.kind === "quote" ? "Scannez pour vérifier ce devis et l’accepter en ligne" : "Scannez pour vérifier l’authenticité de ce document", MARGIN + 80, top + 10, 300, { bold: true });
      at = w.text(`Signé électroniquement par ${data.seller.name} · empreinte ${fingerprint(doc.signature)}`, MARGIN + 80, at + 2, 330, { size: 7.5, color: MUTED });
      w.text(url, MARGIN + 80, at + 2, 330, { size: 7, color: MUTED });
    }
    w.text(`${doc.number} · page ${i - range.start + 1}/${range.count}`, MARGIN + WIDTH - 150, PAGE_HEIGHT - MARGIN - 6, 150, { size: 7.5, color: MUTED, align: "right" });
    if (doc.status === "cancelled") {
      pdf.save().rotate(-35, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] }).opacity(0.12);
      w.text("ANNULÉ", 0, PAGE_HEIGHT / 2 - 50, PAGE_WIDTH, { size: 90, bold: true, color: "#b3152f", align: "center" });
      pdf.restore();
    }
  }
  pdf.end();
  return done;
}
