import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { legalLine } from "../documents/legal";
import { ACCENT, FONTS, MARGIN, MUTED, RULE, WIDTH, Writer, money, registry } from "../documents/pdf";
import { sellerParty } from "../documents/flow";
import { formatDate } from "../forms";
import { supportEmail } from "../mail";
import { getSettings } from "../settings";
import { displayPhone } from "../text";
import type { getPayment, PaymentAttempt } from "./service";

/** The receipt of an online payment, as SATIM asks: printable, and sent by e-mail on request. */
export async function renderReceipt(payment: NonNullable<Awaited<ReturnType<typeof getPayment>>>, attempt: PaymentAttempt): Promise<Buffer> {
  const seller = sellerParty(await getSettings());
  const pdf = new PDFDocument({ size: "A4", margin: 0, info: { Title: `Reçu ${attempt.orderNumber}`, Author: seller.name } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  for (const [name, source] of Object.entries(FONTS)) pdf.registerFont(name, source);
  const w = new Writer(pdf);
  pdf.image(path.join(process.cwd(), "public/brand/osafcom-wordmark.png"), MARGIN, MARGIN, { width: 130 });
  let y = w.text("REÇU DE PAIEMENT EN LIGNE", MARGIN + 200, MARGIN, WIDTH - 200, { size: 15, bold: true, align: "right" });
  w.text(`N° ${attempt.orderNumber}`, MARGIN + 200, y + 2, WIDTH - 200, { size: 11, bold: true, color: ACCENT, align: "right" });
  y = MARGIN + 60;
  for (const line of [seller.name, legalLine(seller), seller.address, registry(seller), [seller.phone, seller.email].filter(Boolean).join(" · ")]) {
    if (line) y = w.text(line, MARGIN, y, WIDTH, { size: 9, bold: line === seller.name });
  }
  y += 14;
  const client = payment.order.company || payment.order.customerName;
  const rows: [string, string][] = [
    ["Résultat", attempt.message || "Paiement accepté"],
    ["Montant payé", money(attempt.amountCents)],
    ["Date et heure", formatDate(attempt.paidAt ?? attempt.updatedAt, true)],
    ["Mode de paiement", "Carte CIB / Edahabia (SATIM)"],
    ["Carte", attempt.pan ?? ""],
    ["N° de transaction", attempt.gatewayOrderId ?? ""],
    ["N° de commande", attempt.orderNumber],
    ["Code d’autorisation", attempt.approvalCode ?? ""],
    ["Référence", payment.reference],
    ["Client", [client, displayPhone(payment.order.phone)].filter(Boolean).join(" · ")],
  ];
  for (const [label, value] of rows) {
    if (!value) continue;
    pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).lineWidth(0.6).stroke();
    w.text(label, MARGIN, y + 6, 150, { color: MUTED });
    y = w.text(value, MARGIN + 160, y + 6, WIDTH - 160, { bold: true }) + 6;
  }
  pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).stroke();
  w.text(`Un problème de paiement par carte ? Le service client de la SATIM répond au 3020. Notre service : ${supportEmail()}.`, MARGIN, y + 16, WIDTH, { color: MUTED });
  pdf.end();
  return done;
}
