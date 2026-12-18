"use client";

import { CheckCircle2, X } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { quoteAction, type LeadState } from "@/app/[lang]/actions";
import type { Dictionary } from "@/lib/i18n/fr";
import type { Locale } from "@/lib/i18n/config";
import type { LeadItem } from "@/lib/db/schema";
import { useCart } from "./cart";

export function QuoteForm({
  lang,
  t,
  checkout,
  initialItems,
  fromCart,
}: {
  lang: Locale;
  t: Dictionary["quote"];
  checkout: { name: string; phone: string; email: string };
  initialItems: LeadItem[];
  fromCart: boolean;
}) {
  const { lines, ready } = useCart();
  const [items, setItems] = useState(initialItems);
  const [state, action, pending] = useActionState<LeadState, FormData>(quoteAction, {});
  // Controlled fields survive a rejected submission.
  const [values, setValues] = useState({ name: "", company: "", phone: "", email: "", message: "" });
  const bind = (name: keyof typeof values) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  useEffect(() => {
    if (fromCart && ready) setItems(lines.map((l) => ({ productId: l.id, name: l.name, quantity: l.quantity })));
  }, [fromCart, ready, lines]);

  if (state.sent) {
    return (
      <div className="panel flex items-start gap-4 p-6" role="status">
        <CheckCircle2 className="size-7 shrink-0 text-emerald-400" />
        <p>{t.sent.replace("{ref}", state.sent)}</p>
      </div>
    );
  }

  return (
    <form action={action} className="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="items" value={JSON.stringify(items)} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -start-[9999px]" />
      {items.length > 0 && (
        <div className="sm:col-span-2">
          <p className="label mb-2 text-white/45">{t.items}</p>
          <ul className="flex flex-wrap gap-2">
            {items.map((item, i) => (
              <li key={item.productId ?? item.name} className="flex items-center gap-2 rounded-full border border-white/15 py-1.5 ps-3 pe-2 text-sm">
                {item.quantity} × {item.name}
                <button type="button" aria-label={`× ${item.name}`} onClick={() => setItems(items.filter((_, j) => j !== i))} className="text-white/40 hover:text-white">
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="field">
        {checkout.name}
        <input {...bind("name")} required minLength={2} autoComplete="name" className="input" />
      </label>
      <label className="field">
        {t.company}
        <input {...bind("company")} autoComplete="organization" className="input" />
      </label>
      <label className="field">
        {checkout.phone}
        <input {...bind("phone")} type="tel" autoComplete="tel" dir="ltr" className="input" />
      </label>
      <label className="field">
        {checkout.email}
        <input {...bind("email")} type="email" autoComplete="email" dir="ltr" className="input" />
      </label>
      <label className="field sm:col-span-2">
        {t.message}
        <textarea {...bind("message")} required={!items.length} rows={5} maxLength={4000} placeholder={t.placeholder} className="input" />
      </label>
      {state.error && (
        <p role="alert" className="rounded-xl bg-rose-500/15 p-3 text-sm text-rose-200 sm:col-span-2">
          {t.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-accent sm:col-span-2 sm:justify-self-start">
        {pending ? t.sending : t.send}
      </button>
    </form>
  );
}
