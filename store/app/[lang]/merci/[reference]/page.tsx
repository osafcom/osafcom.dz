import { CheckCircle2, MessageCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { fill, getDictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { getOrderByToken } from "@/lib/orders";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function Thanks({ params, searchParams }: PageProps<"/[lang]/merci/[reference]">) {
  const { lang: rawLang, reference } = await params;
  const lang = rawLang as Locale;
  const token = String((await searchParams).k ?? "");
  const found = token ? await getOrderByToken(reference, token) : null;
  if (!found) notFound();
  const { order, items } = found;
  const t = getDictionary(lang);
  const store = await getSettings();

  const accounts = [
    ["CCP", store.ccp],
    ["RIB", store.rib],
    ["", store.bankName],
    ["", store.accountHolder],
  ].filter(([, value]) => value);
  const receipt = `https://wa.me/${store.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`${t.done.ref} ${order.reference}`)}`;

  return (
    <div className="wrap max-w-3xl py-10 sm:py-16">
      <CheckCircle2 className="size-14 text-emerald-400" />
      <h1 className="mt-5 text-3xl font-extrabold sm:text-4xl">{t.done.title}</h1>
      <p className="mt-3 text-white/65">{t.done.next}</p>

      <div className="panel mt-8 p-6">
        <p className="label text-white/45">{t.done.ref}</p>
        <p className="mt-1 font-mono text-3xl font-bold text-accent" dir="ltr">
          {order.reference}
        </p>
        <ul className="mt-5 grid gap-2 border-t border-white/10 pt-4 text-sm">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 text-white/70">
              <span>
                {i.quantity} × {i.name}
              </span>
              <span>{formatDZD(i.totalCents, lang)}</span>
            </li>
          ))}
          <li className="flex justify-between gap-4 text-white/70">
            <span>{t.checkout.fee}</span>
            <span>{order.deliveryCents === null ? t.checkout.feeByPhone : order.deliveryCents === 0 ? t.checkout.free : formatDZD(order.deliveryCents, lang)}</span>
          </li>
          <li className="flex justify-between gap-4 border-t border-white/10 pt-3 text-lg font-bold">
            <span>{t.checkout.total}</span>
            <span>{formatDZD(order.totalCents, lang)}</span>
          </li>
        </ul>
      </div>

      {order.paymentMethod === "transfer" && (
        <div className="panel mt-4 p-6">
          <h2 className="text-lg font-bold">{t.done.transferTitle}</h2>
          {accounts.length ? (
            <>
              <dl className="mt-3 grid gap-1 font-mono text-sm" dir="ltr">
                {accounts.map(([label, value]) => (
                  <div key={value}>
                    {label && <span className="text-white/45">{label} : </span>}
                    {value}
                  </div>
                ))}
              </dl>
              <p className="mt-3 text-sm text-white/65">{fill(t.done.transferNote, { ref: order.reference })}</p>
              <a href={receipt} target="_blank" rel="noopener" className="btn btn-line btn-sm mt-4">
                <MessageCircle className="size-4" />
                {t.done.sendReceipt}
              </a>
            </>
          ) : (
            <p className="mt-2 text-white/65">{t.done.transferMissing}</p>
          )}
        </div>
      )}

      <div className="mt-8 flex flex-wrap gap-3">
        <Link href={`/${lang}/suivi?ref=${order.reference}`} className="btn btn-accent">
          {t.done.track}
        </Link>
        <Link href={`/${lang}/boutique`} className="btn btn-line">
          {t.done.again}
        </Link>
      </div>
    </div>
  );
}
