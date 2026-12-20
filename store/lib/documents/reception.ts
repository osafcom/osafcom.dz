import "server-only";
import path from "node:path";
import { eq } from "drizzle-orm";
import PDFDocument from "pdfkit";
import { getClient } from "../clients";
import { db } from "../db";
import { markets, orders } from "../db/schema";
import { formatDate, today } from "../forms";
import { getSettings } from "../settings";
import { orderLines, sellerParty } from "./flow";
import { FONTS, MARGIN, MUTED, PAGE_HEIGHT, RULE, WIDTH, Writer, money } from "./pdf";
import { computeTotals } from "./totals";
import { amountInWords } from "./words";

/** The group of a tender's checklist that lists what is handed over. */
export const DELIVERABLES = "Livrables à remettre";

/**
 * The acceptance record the client and we sign on delivery: what was ordered, what is handed over,
 * any reservation. Dates, quantities received and boxes are left for them to fill in.
 */
export async function renderReception(marketId: string): Promise<Buffer | null> {
  const [market] = await db.select().from(markets).where(eq(markets.id, marketId));
  if (!market) return null;
  const rows = await db.select({ id: orders.id, status: orders.status }).from(orders).where(eq(orders.marketId, market.id));
  const order = rows.find((o) => o.status !== "cancelled" && o.status !== "returned");
  const source = order ? await orderLines(order.id) : null;
  if (!source) return null;
  const [store, client] = await Promise.all([getSettings(), market.clientId ? getClient(market.clientId) : null]);
  const seller = sellerParty(store);
  const total = computeTotals(source.lines, { discountPercent: source.discountPercent, vatExempt: source.vatExempt }).ttcCents;
  // The price schedule holds a short wording of each line; the order holds the full text.
  const short = market.prices.length === source.lines.length ? market.prices.map((p) => p.label) : source.lines.map((l) => l.name);

  const pdf = new PDFDocument({ size: "A4", margin: 0, bufferPages: true, info: { Title: `PV de réception — ${market.contractNumber}`, Author: seller.name } });
  const chunks: Buffer[] = [];
  const done = new Promise<Buffer>((resolve, reject) => {
    pdf.on("data", (chunk: Buffer) => chunks.push(chunk));
    pdf.on("end", () => resolve(Buffer.concat(chunks)));
    pdf.on("error", reject);
  });
  for (const [name, file] of Object.entries(FONTS)) pdf.registerFont(name, file);
  const w = new Writer(pdf);
  // A short head, so that the record and both signatures hold on one page.
  pdf.image(path.join(process.cwd(), "public/brand/osafcom-wordmark.png"), MARGIN, MARGIN, { width: 104 });
  w.text("PROCÈS-VERBAL DE RÉCEPTION", MARGIN + 180, MARGIN - 2, WIDTH - 180, { size: 15, bold: true, align: "right" });
  const identity = w.text([seller.name, seller.address, seller.phone && `Tél. ${seller.phone}`, seller.email].filter(Boolean).join(" · "), MARGIN, MARGIN + 28, WIDTH, { size: 7.5, color: MUTED });
  pdf.moveTo(MARGIN, identity + 6).lineTo(MARGIN + WIDTH, identity + 6).strokeColor(RULE).lineWidth(0.8).stroke();
  let y = identity + 16;
  const room = (height: number) => {
    if (y + height <= PAGE_HEIGHT - MARGIN - 20) return;
    pdf.addPage();
    y = MARGIN;
  };

  const reference = market.contractNumber.replace(/^BC\s*/i, "");
  const facts: [string, string][] = [
    ["Bon de commande", `${reference}${market.contractOn ? ` du ${formatDate(market.contractOn)}` : ""}`],
    ["Service contractant", [client?.name ?? market.authority, client?.address].filter(Boolean).join(" — ")],
    ["Prestataire", `${seller.name} — RC ${seller.rc} — NIF ${seller.nif}`],
    ["Montant TTC", `${money(total)} (${amountInWords(total)})`],
    ["Objet", market.title],
  ];
  for (const [label, value] of facts) {
    w.text(label, MARGIN, y + 1, 110, { size: 8.5, color: MUTED });
    y = w.text(value, MARGIN + 115, y, WIDTH - 115, { size: 9.5 }) + 3;
  }

  y = w.text("Le ....... / ....... / ............ à ........................................, il a été procédé à la réception des prestations suivantes :", MARGIN, y + 8, WIDTH, { size: 9.5 }) + 6;

  const columns = [24, WIDTH - 24 - 45 - 70 - 70, 45, 70, 70];
  const line = (cells: string[], bold = false, fill?: string) => {
    const height = Math.max(...cells.map((c, i) => w.height(c, columns[i] - 8, { size: 8.5 }))) + 8;
    room(height);
    if (fill) pdf.rect(MARGIN, y, WIDTH, height).fill(fill);
    let x = MARGIN;
    cells.forEach((c, i) => {
      w.text(c, x + 4, y + 4, columns[i] - 8, { size: 8.5, bold, align: i >= 2 ? "center" : "left" });
      pdf.rect(x, y, columns[i], height).strokeColor(RULE).lineWidth(0.8).stroke();
      x += columns[i];
    });
    y += height;
  };
  line(["N°", "Désignation", "Unité", "Qté commandée", "Qté reçue"], true, "#f1f1ee");
  source.lines.forEach((l, i) => line([String(i + 1), short[i], l.unit, String(l.quantity), ""]));

  const box = (x: number, at: number) => pdf.rect(x, at + 1.5, 8, 8).strokeColor("#333").lineWidth(0.8).stroke();
  const deliverables = market.checklist.filter((c) => c.group === DELIVERABLES);
  if (deliverables.length) {
    room(40);
    y = w.text("Éléments remis (cocher) :", MARGIN, y + 12, WIDTH, { bold: true, size: 9.5 }) + 4;
    for (const item of deliverables) {
      const height = w.height(item.label, WIDTH - 20, { size: 9 }) + 3;
      room(height);
      box(MARGIN + 2, y);
      w.text(item.label, MARGIN + 18, y, WIDTH - 20, { size: 9 });
      y += height;
    }
  }
  if (source.lines.some((l) => /serveur|hébergement/i.test(l.name))) {
    room(50);
    y = w.text("Hébergement : nom de domaine ........................................  serveur ........................................", MARGIN, y + 12, WIDTH, { size: 9.5 });
    y = w.text("mis en service le ....... / ....... / ............  pour une durée d’une (1) année.", MARGIN, y + 6, WIDTH, { size: 9.5 });
  }
  room(150);
  y = w.text("Réserves éventuelles :", MARGIN, y + 14, WIDTH, { bold: true, size: 9.5 });
  for (let i = 0; i < 2; i++) y = w.text(".".repeat(160), MARGIN, y + 6, WIDTH, { size: 8, color: MUTED });
  y += 10;
  box(MARGIN + 2, y);
  w.text("Réception prononcée sans réserve", MARGIN + 18, y, 220, { size: 9.5 });
  box(MARGIN + 260, y);
  w.text("Réception prononcée avec réserves", MARGIN + 276, y, 220, { size: 9.5 });
  y = w.text(`Fait à ${client?.commune || "........................"}, le ....... / ....... / ............ en ............ exemplaires.`, MARGIN, y + 20, WIDTH, { size: 9.5 });

  room(104);
  const half = (WIDTH - 14) / 2;
  for (const [x, title] of [[MARGIN, "Pour le service contractant"], [MARGIN + half + 14, "Pour le prestataire"]] as const) {
    w.text(title, x, y + 12, half, { bold: true, size: 9.5 });
    w.text("Nom, qualité, signature et cachet", x, y + 26, half, { size: 8, color: MUTED });
    pdf.roundedRect(x, y + 40, half, 62, 6).strokeColor(RULE).lineWidth(0.8).stroke();
  }

  const pages = pdf.bufferedPageRange();
  for (let i = pages.start; i < pages.start + pages.count; i++) {
    pdf.switchToPage(i);
    w.text(`PV de réception · ${reference} · établi le ${formatDate(today())} · page ${i - pages.start + 1}/${pages.count}`, MARGIN, PAGE_HEIGHT - MARGIN + 4, WIDTH, { size: 7.5, color: MUTED, align: "right" });
  }
  pdf.end();
  return done;
}
