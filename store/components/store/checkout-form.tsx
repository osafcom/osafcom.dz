"use client";

import { Banknote, Landmark, Store, Truck, Warehouse } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { placeOrderAction, type CheckoutState } from "@/app/[lang]/actions";
import type { Dictionary } from "@/lib/i18n/fr";
import type { Locale } from "@/lib/i18n/config";
import { formatDZD } from "@/lib/money";
import type { Fee } from "@/lib/settings";
import { useCart } from "./cart";

type Mode = "home" | "desk" | "pickup";

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, k) => values[k] ?? "");

export function CheckoutForm({
  lang,
  t,
  emptyCart,
  wilayas,
  defaultFee,
  wilayaFees,
  pickupEnabled,
  phone,
}: {
  lang: Locale;
  t: Dictionary["checkout"];
  emptyCart: { empty: string; browse: string };
  wilayas: { code: number; name: string }[];
  defaultFee: Fee;
  wilayaFees: Record<string, Fee>;
  pickupEnabled: boolean;
  phone: string;
}) {
  const router = useRouter();
  const { lines, ready, subtotal, clear } = useCart();
  const [state, action, pending] = useActionState<CheckoutState, FormData>(placeOrderAction, {});
  const [wilaya, setWilaya] = useState("");
  const [mode, setMode] = useState<Mode>("home");
  const [business, setBusiness] = useState(false);
  const [key, setKey] = useState("");
  const [done, setDone] = useState(false);

  // One key per cart: a double click or a retry must not create two orders.
  useEffect(() => {
    const existing = sessionStorage.getItem("osafcom-order-key");
    const value = existing ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    sessionStorage.setItem("osafcom-order-key", value);
    setKey(value);
  }, []);

  useEffect(() => {
    if (!state.redirect) return;
    setDone(true);
    sessionStorage.removeItem("osafcom-order-key");
    clear();
    router.push(state.redirect);
  }, [state, clear, router]);

  if (!ready || done) return <div className="h-96" />;
  if (!lines.length) {
    return (
      <div className="panel mt-8 grid place-items-center gap-4 p-14 text-center">
        <p className="text-white/60">{emptyCart.empty}</p>
        <Link href={`/${lang}/boutique`} className="btn btn-accent">
          {emptyCart.browse}
        </Link>
      </div>
    );
  }

  const fee = mode === "pickup" ? 0 : wilaya ? (wilayaFees[wilaya]?.[mode] ?? defaultFee[mode]) : null;
  const modes: { value: Mode; icon: typeof Truck }[] = [
    { value: "home", icon: Truck },
    { value: "desk", icon: Warehouse },
    ...(pickupEnabled ? [{ value: "pickup" as const, icon: Store }] : []),
  ];
  const choice = "flex cursor-pointer items-start gap-3 rounded-2xl border border-white/12 p-4 has-checked:border-accent has-checked:bg-accent/10";

  return (
    <form action={action} className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_24rem]">
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="idempotencyKey" value={key} />
      <input type="hidden" name="lines" value={JSON.stringify(lines.map((l) => ({ productId: l.id, quantity: l.quantity })))} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -start-[9999px]" />

      <div className="grid gap-6">
        <fieldset className="panel grid gap-4 p-5 sm:grid-cols-2">
          <legend className="sr-only">{t.contact}</legend>
          <h2 className="text-lg font-semibold sm:col-span-2">{t.contact}</h2>
          <label className="field">
            {t.name}
            <input name="name" required minLength={2} autoComplete="name" className="input" />
          </label>
          <label className="field">
            {t.phone}
            <input name="phone" type="tel" inputMode="tel" required autoComplete="tel" placeholder={t.phoneHint} dir="ltr" className="input" />
          </label>
          <label className="field sm:col-span-2">
            {t.email}
            <input name="email" type="email" autoComplete="email" dir="ltr" className="input" />
          </label>
          <label className="flex items-center gap-2.5 text-sm sm:col-span-2">
            <input type="checkbox" checked={business} onChange={(e) => setBusiness(e.target.checked)} className="size-4 accent-[#f55e11]" />
            {t.needInvoice}
          </label>
          {business && (
            <>
              <label className="field">
                {t.company}
                <input name="company" autoComplete="organization" className="input" />
              </label>
              <label className="field">
                {t.taxId}
                <input name="taxId" dir="ltr" className="input" />
              </label>
            </>
          )}
        </fieldset>

        <fieldset className="panel grid gap-4 p-5 sm:grid-cols-2">
          <legend className="sr-only">{t.delivery}</legend>
          <h2 className="text-lg font-semibold sm:col-span-2">{t.delivery}</h2>
          <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
            {modes.map(({ value, icon: Icon }) => (
              <label key={value} className={choice}>
                <input type="radio" name="deliveryMode" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
                <Icon className="size-5 shrink-0 text-accent" />
                <span className="text-sm font-semibold">{t.modes[value]}</span>
              </label>
            ))}
          </div>
          <label className="field">
            {t.wilaya}
            <select name="wilaya" required value={wilaya} onChange={(e) => setWilaya(e.target.value)} className="input">
              <option value="" disabled>
                {t.choose}
              </option>
              {wilayas.map((w) => (
                <option key={w.code} value={w.code}>
                  {String(w.code).padStart(2, "0")} · {w.name}
                </option>
              ))}
            </select>
          </label>
          {mode !== "pickup" && (
            <>
              <label className="field">
                {t.commune}
                <input name="commune" required autoComplete="address-level2" className="input" />
              </label>
              <label className="field sm:col-span-2">
                {t.address}
                <input name="address" autoComplete="street-address" className="input" />
              </label>
            </>
          )}
        </fieldset>

        <fieldset className="panel grid gap-3 p-5 sm:grid-cols-2">
          <legend className="sr-only">{t.payment}</legend>
          <h2 className="text-lg font-semibold sm:col-span-2">{t.payment}</h2>
          {[
            { value: "cod", label: t.cod, hint: t.codHint, icon: Banknote },
            { value: "transfer", label: t.transfer, hint: t.transferHint, icon: Landmark },
          ].map(({ value, label, hint, icon: Icon }) => (
            <label key={value} className={choice}>
              <input type="radio" name="paymentMethod" value={value} defaultChecked={value === "cod"} className="sr-only" />
              <Icon className="size-5 shrink-0 text-accent" />
              <span>
                <span className="block text-sm font-semibold">{label}</span>
                <span className="text-xs text-white/50">{hint}</span>
              </span>
            </label>
          ))}
          <label className="field sm:col-span-2">
            {t.notes}
            <textarea name="notes" rows={2} maxLength={1000} className="input" />
          </label>
        </fieldset>
      </div>

      <aside className="panel grid gap-4 p-5 lg:sticky lg:top-24">
        <h2 className="text-lg font-semibold">{t.summary}</h2>
        <ul className="grid gap-2 text-sm text-white/65">
          {lines.map((l) => (
            <li key={l.id} className="flex justify-between gap-3">
              <span>
                {l.quantity} × {l.name}
              </span>
              <span className="shrink-0">{formatDZD(l.priceCents * l.quantity, lang)}</span>
            </li>
          ))}
        </ul>
        <div className="flex justify-between border-t border-white/10 pt-3 text-sm">
          <span className="text-white/65">{t.fee}</span>
          <span>{fee === null ? t.feeByPhone : fee === 0 ? t.free : formatDZD(fee, lang)}</span>
        </div>
        <div className="flex items-baseline justify-between text-lg">
          <span>{t.total}</span>
          <strong className="text-2xl">{formatDZD(subtotal + (fee ?? 0), lang)}</strong>
        </div>
        {state.error && (
          <p role="alert" className="rounded-xl bg-rose-500/15 p-3 text-sm text-rose-200">
            {fill(t.errors[state.error], { name: state.name ?? "", phone })}
          </p>
        )}
        <button type="submit" disabled={pending || !key} className="btn btn-accent">
          {pending ? t.placing : t.place}
        </button>
      </aside>
    </form>
  );
}
