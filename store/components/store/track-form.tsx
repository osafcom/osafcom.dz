"use client";

import { Check } from "lucide-react";
import { useActionState, useState } from "react";
import { trackAction, type TrackState } from "@/app/[lang]/actions";
import type { Dictionary } from "@/lib/i18n/fr";
import type { Locale } from "@/lib/i18n/config";
import { formatDZD } from "@/lib/money";

const STEPS = ["new", "confirmed", "preparing", "shipped", "delivered"] as const;

export function TrackForm({ lang, t, initialReference }: { lang: Locale; t: Dictionary["track"]; initialReference: string }) {
  const [state, action, pending] = useActionState<TrackState, FormData>(trackAction, {});
  const [reference, setReference] = useState(initialReference);
  const [phone, setPhone] = useState("");
  const order = state.order;
  const step = order ? STEPS.indexOf(order.status as (typeof STEPS)[number]) : -1;

  return (
    <div className="grid gap-6">
      <form action={action} className="panel grid gap-4 p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-7">
        <label className="field">
          {t.ref}
          <input name="reference" required value={reference} onChange={(e) => setReference(e.target.value)} placeholder="OSF-XXXXXX" dir="ltr" className="input uppercase" />
        </label>
        <label className="field">
          {t.phone}
          <input name="phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} dir="ltr" className="input" />
        </label>
        <button type="submit" disabled={pending} className="btn btn-accent">
          {t.submit}
        </button>
      </form>

      {state.notFound && !pending && <p role="alert" className="panel p-5 text-white/70">{t.notFound}</p>}

      {order && (
        <section className="panel grid gap-6 p-5 sm:p-7" aria-live="polite">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-mono text-lg" dir="ltr">{order.reference}</p>
            <p className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-night">{t.statuses[order.status]}</p>
          </div>
          {step >= 0 && (
            <ol className="grid gap-3 sm:grid-cols-5">
              {STEPS.map((name, i) => (
                <li key={name} className={`flex items-center gap-2 text-sm sm:flex-col sm:items-start ${i <= step ? "text-white" : "text-white/35"}`}>
                  <span className={`grid size-7 place-items-center rounded-full border ${i <= step ? "border-accent bg-accent text-night" : "border-white/20"}`}>
                    {i <= step ? <Check className="size-4" /> : i + 1}
                  </span>
                  {t.statuses[name]}
                </li>
              ))}
            </ol>
          )}
          <ul className="grid gap-1.5 border-t border-white/10 pt-4 text-sm text-white/70">
            {order.items.map((item) => (
              <li key={item.name}>
                {item.quantity} × {item.name}
              </li>
            ))}
            <li className="pt-2 text-base font-bold text-white">{formatDZD(order.totalCents, lang)}</li>
          </ul>
        </section>
      )}
    </div>
  );
}
