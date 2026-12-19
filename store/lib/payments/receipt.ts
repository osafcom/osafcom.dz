import "server-only";
import PDFDocument from "pdfkit";
import { FONTS, MARGIN, MUTED, RULE, WIDTH, Writer, drawLetterhead, money } from "../documents/pdf";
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
  let y = drawLetterhead(w, seller, "REÇU DE PAIEMENT", attempt.orderNumber) + 6;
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
  // A line between rows; the letterhead already ends with one.
  for (const [i, [label, value]] of rows.filter((row) => row[1]).entries()) {
    if (i) pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).lineWidth(0.6).stroke();
    w.text(label, MARGIN, y + 6, 150, { color: MUTED });
    y = w.text(value, MARGIN + 160, y + 6, WIDTH - 160, { bold: true }) + 6;
  }
  pdf.moveTo(MARGIN, y).lineTo(MARGIN + WIDTH, y).strokeColor(RULE).stroke();
  w.text(`Un problème de paiement par carte ? Le service client de la SATIM répond au 3020. Notre service : ${supportEmail()}.`, MARGIN, y + 16, WIDTH, { color: MUTED });
  pdf.end();
  return done;
}
