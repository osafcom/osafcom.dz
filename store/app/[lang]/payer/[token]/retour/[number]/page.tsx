import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ReceiptActions } from "@/components/store/receipt-actions";
import { formatDate } from "@/lib/forms";
import { getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { announcePayment } from "@/lib/payments/notify";
import { getPayment, settlePayment } from "@/lib/payments/service";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Where SATIM sends the buyer back. What happened is asked of SATIM, never read from this address. */
export default async function PaymentResultPage({ params }: PageProps<"/[lang]/payer/[token]/retour/[number]">) {
  const { lang: raw, token, number } = await params;
  const lang = raw as Locale;
  const result = await settlePayment(token, number);
  if (!result) notFound();
  const { attempt, paidNow, rejected } = result;
  const found = (await getPayment(token))!;
  if (paidNow) after(() => announcePayment(found, attempt));
  const t = getDictionary(lang).pay;

  const paid = attempt.status === "paid";
  const pending = attempt.status === "pending";
  const Icon = paid ? CheckCircle2 : pending ? Clock : XCircle;
  const title = paid ? t.accepted : rejected ? t.rejected : pending ? t.pending : t.failed;
  const rows: [string, string, boolean?][] = [
    [t.reference, found.reference],
    [t.amount, formatDZD(attempt.amountCents)],
    [t.transactionId, attempt.gatewayOrderId ?? "", true],
    [t.orderNumber, attempt.orderNumber, true],
    [t.approval, attempt.approvalCode ?? "", true],
    [t.date, formatDate(attempt.paidAt ?? attempt.updatedAt, true)],
    [t.method, t.methodValue],
  ];

  return (
    <div className="wrap max-w-xl py-8 sm:py-12">
      <div className="panel grid gap-5 p-5 sm:p-7" role="status">
        <div className="grid justify-items-center gap-3 text-center">
          <Icon className={`size-12 ${paid ? "text-emerald-400" : pending ? "text-amber-300" : "text-rose-400"}`} />
          <h1 className="text-2xl font-extrabold">{title}</h1>
          {attempt.message && <p className="text-white/70" dir="auto">{attempt.message}</p>}
          {pending && <p className="text-sm text-white/60">{t.pendingText}</p>}
        </div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y border-white/10 py-4 text-sm">
          {rows.map(([label, value, mono]) =>
            value ? (
              <div key={label} className="contents">
                <dt className="text-white/50">{label}</dt>
                <dd className={`text-end break-all ${mono ? "font-mono" : "font-semibold"}`} dir="ltr">{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
        {paid ? (
          <ReceiptActions t={t} token={token} number={attempt.orderNumber} email={attempt.email} />
        ) : (
          found.request.status === "open" && (
            <Link href={`/${lang}/payer/${token}`} className="btn btn-accent justify-center">
              {t.retry}
            </Link>
          )
        )}
        <p className="text-xs text-white/45">{t.help}</p>
      </div>
    </div>
  );
}
