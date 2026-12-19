import { CheckCircle2, CreditCard } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PayForm } from "@/components/store/pay-form";
import { getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { newCaptcha } from "@/lib/payments/captcha";
import { getPayment, paymentsEnabled } from "@/lib/payments/service";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function PayPage({ params }: PageProps<"/[lang]/payer/[token]">) {
  const { lang: raw, token } = await params;
  const lang = raw as Locale;
  const found = await getPayment(token);
  if (!found) notFound();
  const t = getDictionary(lang).pay;
  const amount = Math.min(found.request.amountCents, found.due);
  const paid = found.attempts.find((a) => a.status === "paid");
  const client = found.order.company || found.order.customerName;
  const open = found.request.status === "open" && found.due > 0;

  return (
    <div className="wrap max-w-xl py-8 sm:py-12">
      <h1 className="display d-section">{t.title}</h1>
      <div className="panel mt-6 grid gap-5 p-5 sm:p-7">
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5 text-sm">
          <dt className="text-white/50">{t.reference}</dt>
          <dd className="font-mono" dir="ltr">{found.reference}</dd>
          <dt className="text-white/50">{t.client}</dt>
          <dd>{client}</dd>
        </dl>
        {open && (
          <div className="rounded-2xl border border-accent/40 bg-accent/10 p-4 text-center">
            <p className="text-sm text-white/60">{t.amount}</p>
            <p className="mt-1 text-3xl font-extrabold" dir="ltr">{formatDZD(amount)}</p>
          </div>
        )}
        {open && paymentsEnabled() ? (
          <>
            <p className="flex items-center justify-center gap-2 text-sm text-white/70">
              <CreditCard className="size-4 text-accent" />
              <span className="rounded-md border border-white/20 px-2 py-0.5 font-bold">CIB</span>
              <span className="rounded-md border border-[#f0c01e]/60 px-2 py-0.5 font-bold text-[#f0c01e]">Edahabia</span>
            </p>
            <PayForm lang={lang} t={t} token={token} email={found.order.email} captcha={await newCaptcha(token)} />
            <p className="text-xs text-white/45">{t.secure}</p>
          </>
        ) : found.request.status === "paid" || found.due <= 0 ? (
          <div className="grid justify-items-center gap-3 text-center">
            <CheckCircle2 className="size-10 text-emerald-400" />
            <p>{t.alreadyPaid}</p>
            {paid && (
              <Link href={`/${lang}/payer/${token}/retour/${paid.orderNumber}`} className="btn btn-line">
                {t.receipt}
              </Link>
            )}
          </div>
        ) : (
          <p className="text-white/70">{found.request.status === "cancelled" ? t.closed : t.unavailable}</p>
        )}
        <p className="border-t border-white/10 pt-4 text-xs text-white/45">{t.help}</p>
      </div>
    </div>
  );
}
