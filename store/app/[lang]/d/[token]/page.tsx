import { and, desc, eq } from "drizzle-orm";
import { BadgeCheck, CreditCard, Download, ShieldAlert, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AnswerForm } from "@/components/store/answer-form";
import { db } from "@/lib/db";
import { documents, warranties } from "@/lib/db/schema";
import { legalLine, letterhead } from "@/lib/documents/legal";
import { verifyDocument } from "@/lib/documents/sign";
import { getDocumentByToken, isExpired, type DocumentKind } from "@/lib/documents/store";
import type { Party, Seller } from "@/lib/documents/types";
import { formatDate, today } from "@/lib/forms";
import { fill, getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { MIN_CENTS, amountDue, payableInvoice, paymentsEnabled } from "@/lib/payments/service";
import { getSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";

const TITLES: Record<Locale, Record<DocumentKind, string>> = {
  fr: { request: "Demande de devis", quote: "Devis", purchase_order: "Bon de commande", delivery_note: "Bon de livraison", invoice: "Facture", credit_note: "Facture d’avoir" },
  en: { request: "Quote request", quote: "Quote", purchase_order: "Purchase order", delivery_note: "Delivery note", invoice: "Invoice", credit_note: "Credit note" },
  ar: { request: "طلب عرض سعر", quote: "عرض سعر", purchase_order: "سند طلب", delivery_note: "وصل تسليم", invoice: "فاتورة", credit_note: "فاتورة دائنة" },
};

// The link holds the document's secret: never indexed.
export async function generateMetadata({ params }: PageProps<"/[lang]/d/[token]">): Promise<Metadata> {
  const { lang, token } = await params;
  const doc = await getDocumentByToken(token);
  const title = doc && doc.status !== "draft" ? `${TITLES[lang as Locale][doc.kind]} ${doc.number}` : undefined;
  return { title, robots: { index: false, follow: false } };
}

/** The company's letterhead, as on the PDF. */
function SellerCard({ title, seller }: { title: string; seller: Seller }) {
  return (
    <div className="panel p-4">
      <p className="label mb-2 text-white/45">{title}</p>
      <p className="font-semibold">{seller.name}</p>
      <dl className="mt-1 grid gap-0.5 text-sm text-white/60" dir="ltr">
        {letterhead(seller)
          .flat()
          .map(([label, value]) => (
            <div key={label} className="flex flex-wrap gap-x-1.5">
              <dt className="text-white/40">{label} :</dt>
              <dd className="min-w-0 break-words">{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}

function PartyCard({ title, party }: { title: string; party: Party }) {
  return (
    <div className="panel p-4">
      <p className="label mb-2 text-white/45">{title}</p>
      <p className="font-semibold">{party.name}</p>
      <div className="mt-1 text-sm text-white/60">
        {legalLine(party) && <p>{legalLine(party)}</p>}
        {party.activity && <p>{party.activity}</p>}
        {party.contactName && <p>{party.contactName}</p>}
        {party.address && <p>{party.address}</p>}
        {(party.phone || party.email) && <p dir="ltr">{[party.phone, party.email].filter(Boolean).join(" · ")}</p>}
        {(party.rc || party.nif) && <p dir="ltr">{[party.rc && `RC ${party.rc}`, party.nif && `NIF ${party.nif}`, party.nis && `NIS ${party.nis}`, party.ai && `AI ${party.ai}`].filter(Boolean).join(" · ")}</p>}
      </div>
    </div>
  );
}

export default async function DocumentPage({ params }: PageProps<"/[lang]/d/[token]">) {
  const { lang: raw, token } = await params;
  const lang = raw as Locale;
  const doc = await getDocumentByToken(token);
  if (!doc || doc.status === "draft") notFound();
  const t = getDictionary(lang).doc;
  const { data } = doc;
  const [valid, store, purchaseOrder, covers] = await Promise.all([
    verifyDocument(doc),
    getSettings(),
    doc.kind === "quote"
      ? db.select().from(documents).where(and(eq(documents.parentId, doc.id), eq(documents.kind, "purchase_order"))).then((r) => r[0])
      : undefined,
    doc.kind === "delivery_note"
      ? db.select().from(warranties).where(eq(warranties.documentId, doc.id))
      : doc.kind === "invoice" && doc.orderId
        ? db.select().from(warranties).where(eq(warranties.orderId, doc.orderId)).orderBy(desc(warranties.endsOn))
        : [],
  ]);
  const priced = doc.kind !== "request" && doc.kind !== "delivery_note";
  const expired = isExpired(doc);
  const { totals } = data;
  const money = (cents: number) => formatDZD(cents, lang);
  // An unpaid invoice can be settled online from here (the printed QR code leads to it too).
  const due = payableInvoice(doc) && paymentsEnabled() ? await amountDue(doc.orderId!, doc.id) : null;

  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <p className={`mb-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm ${valid ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200" : "border-rose-500/50 bg-rose-500/15 text-rose-200"}`}>
        {valid ? <ShieldCheck className="size-5 shrink-0" /> : <ShieldAlert className="size-5 shrink-0" />}
        {valid ? t.verified : t.tampered}
      </p>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display d-page">{TITLES[lang][doc.kind]}</h1>
          <p className="mt-2 font-mono text-accent" dir="ltr">
            {doc.number}
          </p>
          <p className="mt-1 text-sm text-white/55">
            {t.date} : {formatDate(data.issuedAt)}
            {doc.kind === "quote" && data.validUntil && ` · ${t.validUntil} ${formatDate(data.validUntil)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {due !== null &&
            (due >= MIN_CENTS ? (
              <a href={`/${lang}/d/${doc.token}/payer`} className="btn btn-accent">
                <CreditCard className="size-4" />
                {getDictionary(lang).pay.payNow} <span dir="ltr">{money(due)}</span>
              </a>
            ) : (
              <span className="flex items-center gap-2 text-sm text-emerald-300">
                <BadgeCheck className="size-4" />
                {getDictionary(lang).pay.alreadyPaid}
              </span>
            ))}
          <a href={`/api/d/${doc.token}/pdf`} className={`btn ${due && due >= MIN_CENTS ? "btn-line" : "btn-accent"}`}>
            <Download className="size-4" />
            {t.download}
          </a>
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <SellerCard title={t.from} seller={data.seller} />
        <PartyCard title={t.to} party={data.buyer} />
      </div>

      {data.lines.length > 0 && (
        <div className="panel mt-4 overflow-x-auto p-2">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-start text-white/45">
                <th className="p-2 text-start font-medium">{t.designation}</th>
                <th className="p-2 text-end font-medium">{t.quantity}</th>
                {priced && <th className="hidden p-2 text-end font-medium sm:table-cell">{t.unitPrice}</th>}
                {priced && <th className="p-2 text-end font-medium">{t.total}</th>}
              </tr>
            </thead>
            <tbody>
              {data.lines.map((line, i) => (
                <tr key={i} className="border-t border-white/10 align-top">
                  <td className="p-2">
                    {line.name}
                    {line.description && <span className="block text-xs text-white/45">{line.description}</span>}
                    {!!line.serials?.length && <span className="block text-xs text-white/45" dir="ltr">S/N : {line.serials.join(", ")}</span>}
                  </td>
                  <td className="p-2 text-end">
                    {line.quantity} {line.unit !== "unité" && line.unit}
                  </td>
                  {priced && <td className="hidden whitespace-nowrap p-2 text-end sm:table-cell">{money(line.unitHtCents)}</td>}
                  {priced && <td className="whitespace-nowrap p-2 text-end">{money(line.quantity * line.unitHtCents)}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {priced && (
        <dl className="ms-auto mt-4 grid max-w-sm grid-cols-[1fr_auto] gap-x-6 gap-y-1 text-sm">
          {totals.discountCents > 0 && (
            <>
              <dt className="text-white/55">{t.discount} {data.discountPercent} %</dt>
              <dd className="text-end">−{money(totals.discountCents)}</dd>
            </>
          )}
          <dt className="text-white/55">{t.ht}</dt>
          <dd className="text-end">{money(totals.htCents)}</dd>
          {totals.taxes.map((tax) => (
            <div key={tax.rate} className="contents">
              <dt className="text-white/55">{t.tax} {Math.round(tax.rate * 100)} %</dt>
              <dd className="text-end">{money(tax.taxCents)}</dd>
            </div>
          ))}
          {totals.stampCents > 0 && (
            <>
              <dt className="text-white/55">{t.stamp}</dt>
              <dd className="text-end">{money(totals.stampCents)}</dd>
            </>
          )}
          <dt className="mt-2 text-lg font-bold">{t.net}</dt>
          <dd className="mt-2 text-end text-lg font-extrabold text-accent">{money(totals.netCents)}</dd>
        </dl>
      )}

      {(data.message || data.notes) && <p className="panel mt-5 whitespace-pre-line p-4 text-sm text-white/70">{data.message ?? data.notes}</p>}

      {covers.length > 0 && (
        <div className="panel mt-5 p-4">
          <h2 className="mb-2 font-bold">{t.warranty}</h2>
          <ul className="grid gap-1.5 text-sm">
            {covers.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-2">
                <span>
                  {c.name}
                  {c.serial && <span className="text-white/45" dir="ltr"> · {c.serial}</span>}
                </span>
                <span className={c.endsOn >= today() ? "text-emerald-300" : "text-white/45"}>
                  {fill(c.endsOn >= today() ? t.until : t.ended, { date: formatDate(c.endsOn) })}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-6">
        {doc.kind === "request" && doc.status === "received" && <p className="panel p-4 text-white/70">{t.pending}</p>}
        {doc.kind === "quote" && doc.status === "sent" && !expired && <AnswerForm token={doc.token} t={t} />}
        {expired && <p className="panel p-4 text-amber-200">{t.expired}</p>}
        {doc.status === "accepted" && (
          <div className="panel flex flex-wrap items-center gap-4 p-5">
            <BadgeCheck className="size-8 text-emerald-400" />
            <p className="flex-1">{fill(t.accepted, { ref: purchaseOrder?.number ?? "" })}</p>
            {purchaseOrder && (
              <a href={`/${lang}/d/${purchaseOrder.token}`} className="btn btn-line">
                {t.purchaseOrder}
              </a>
            )}
          </div>
        )}
        {doc.status === "declined" && <p className="panel p-4 text-white/70">{t.declined}</p>}
      </div>

      <p className="mt-8 text-sm text-white/45">{fill(t.contact, { phone: displayPhone(store.phone) })}</p>
    </div>
  );
}
