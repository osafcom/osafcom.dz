"use client";

import { CheckCircle2, Download, Minus, Plus, Search, X } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { quoteRequestAction, searchCatalogAction, type QuoteState } from "@/app/[lang]/actions";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/fr";
import { useCart } from "./cart";

type Item = { productId: string; name: string; quantity: number };
type Service = { id: string; name: string; summary: string; unit: string };
type Found = { id: string; name: string; unit: string };

const FIELDS = ["name", "company", "phone", "email", "wilaya", "address", "rc", "nif", "nis", "ai", "message"] as const;
type Field = (typeof FIELDS)[number];

export function QuoteBuilder({
  lang,
  t,
  services,
  initialItems,
  fromCart,
  wilayas,
}: {
  lang: Locale;
  t: Dictionary["quote"];
  services: Service[];
  initialItems: Item[];
  fromCart: boolean;
  wilayas: { code: number; name: string }[];
}) {
  const { lines, ready } = useCart();
  const [items, setItems] = useState<Item[]>(initialItems);
  const [clientType, setClientType] = useState<"company" | "individual">("company");
  const [state, action, pending] = useActionState<QuoteState, FormData>(quoteRequestAction, {});
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[] | null>(null);
  const [fileTooBig, setFileTooBig] = useState(false);
  const latest = useRef(0);
  // Controlled fields survive a rejected submission.
  const [values, setValues] = useState<Record<Field, string>>(Object.fromEntries(FIELDS.map((f) => [f, ""])) as Record<Field, string>);
  const bind = (name: Field) => ({
    name,
    value: values[name],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setValues((v) => ({ ...v, [name]: e.target.value })),
  });

  useEffect(() => {
    if (fromCart && ready) setItems(lines.map((l) => ({ productId: l.id, name: l.name, quantity: l.quantity })));
  }, [fromCart, ready, lines]);

  useEffect(() => {
    const id = ++latest.current;
    if (query.trim().length < 2) return setResults(null);
    const timer = setTimeout(async () => {
      const found = await searchCatalogAction(query);
      if (id === latest.current) setResults(found);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const add = (productId: string, name: string) => {
    setItems((list) => (list.some((i) => i.productId === productId) ? list.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i)) : [...list, { productId, name, quantity: 1 }]));
  };
  const setQuantity = (productId: string, quantity: number) =>
    setItems((list) => (quantity < 1 ? list.filter((i) => i.productId !== productId) : list.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(9999, quantity) } : i))));

  if (state.done) {
    const { number, token } = state.done;
    return (
      <div className="panel grid gap-4 p-6 sm:p-8" role="status">
        <CheckCircle2 className="size-10 text-emerald-400" />
        <h2 className="display d-section">{t.done}</h2>
        <p className="max-w-xl text-white/70">{t.doneText.replace("{ref}", number)}</p>
        <div className="flex flex-wrap gap-3">
          <a href={`/api/d/${token}/pdf`} className="btn btn-accent">
            <Download className="size-4" />
            {t.download}
          </a>
          <Link href={`/${lang}/d/${token}`} className="btn btn-line">
            {t.view}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="grid gap-5">
      <input type="hidden" name="locale" value={lang} />
      <input type="hidden" name="items" value={JSON.stringify(items.map((i) => ({ productId: i.productId, quantity: i.quantity })))} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -start-[9999px]" />

      <section className="panel grid gap-4 p-5 sm:p-7">
        <h2 className="text-lg font-bold">{t.items}</h2>
        {services.length > 0 && (
          <div>
            <p className="label mb-2 text-white/45">{t.services}</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {services.map((s) => (
                <li key={s.id}>
                  <button type="button" onClick={() => add(s.id, s.name)} className="flex h-full w-full items-start gap-3 rounded-xl border border-white/10 p-3 text-start hover:border-accent/60">
                    <Plus className="mt-0.5 size-4 shrink-0 text-accent" />
                    <span>
                      <span className="block font-semibold">{s.name}</span>
                      {s.summary && <span className="mt-0.5 block text-xs text-white/50">{s.summary}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute start-3.5 top-3.5 size-4 text-white/40" />
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t.search} className="input !ps-10" onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
          {results && (
            <ul className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-white/15 bg-coal p-1 shadow-2xl">
              {results.length === 0 && <li className="p-3 text-sm text-white/50">{t.noResult}</li>}
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-white/10"
                    onClick={() => {
                      add(r.id, r.name);
                      setQuery("");
                    }}
                  >
                    {r.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-white/45">{t.empty}</p>
        ) : (
          <ul className="divide-y divide-white/10">
            {items.map((item) => (
              <li key={item.productId} className="flex items-center gap-3 py-2.5">
                <span className="min-w-0 flex-1 text-sm">{item.name}</span>
                <span className="flex items-center gap-1 rounded-full border border-white/15 p-1">
                  <button type="button" onClick={() => setQuantity(item.productId, item.quantity - 1)} aria-label={`${t.quantity} -`} className="grid size-7 place-items-center rounded-full hover:bg-white/10">
                    <Minus className="size-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={9999}
                    value={item.quantity}
                    aria-label={t.quantity}
                    onChange={(e) => setQuantity(item.productId, Number(e.target.value) || 1)}
                    className="w-12 bg-transparent text-center text-sm outline-none"
                  />
                  <button type="button" onClick={() => setQuantity(item.productId, item.quantity + 1)} aria-label={`${t.quantity} +`} className="grid size-7 place-items-center rounded-full hover:bg-white/10">
                    <Plus className="size-3.5" />
                  </button>
                </span>
                <button type="button" onClick={() => setQuantity(item.productId, 0)} aria-label={t.remove} className="p-1 text-white/40 hover:text-white">
                  <X className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <label className="field">
          {t.message}
          <textarea {...bind("message")} rows={5} maxLength={5000} placeholder={t.placeholder} className="input" />
        </label>
        <label className="field">
          {t.attachment}
          <input
            type="file"
            name="attachment"
            accept="application/pdf"
            className="text-sm text-white/70"
            onChange={(e) => {
              const big = (e.target.files?.[0]?.size ?? 0) > 8 * 1024 * 1024;
              e.target.setCustomValidity(big ? t.tooBig : "");
              setFileTooBig(big);
            }}
          />
          {fileTooBig && <span className="text-sm text-rose-300">{t.tooBig}</span>}
        </label>
      </section>

      <section className="panel grid gap-4 p-5 sm:grid-cols-2 sm:p-7">
        <h2 className="text-lg font-bold sm:col-span-2">{t.info}</h2>
        <div className="flex gap-2 sm:col-span-2" role="radiogroup">
          {(["company", "individual"] as const).map((type) => (
            <label key={type} className={`btn btn-sm cursor-pointer ${clientType === type ? "btn-accent" : "btn-line"}`}>
              <input type="radio" name="clientType" value={type} checked={clientType === type} onChange={() => setClientType(type)} className="sr-only" />
              {t[type]}
            </label>
          ))}
        </div>
        {clientType === "company" && (
          <label className="field sm:col-span-2">
            {t.companyName}
            <input {...bind("company")} required autoComplete="organization" className="input" />
          </label>
        )}
        <label className="field">
          {clientType === "company" ? t.contact : t.name}
          <input {...bind("name")} required minLength={2} autoComplete="name" className="input" />
        </label>
        <label className="field">
          {t.phone}
          <input {...bind("phone")} required type="tel" autoComplete="tel" dir="ltr" className="input" />
        </label>
        <label className="field">
          {t.email}
          <input {...bind("email")} type="email" autoComplete="email" dir="ltr" className="input" />
        </label>
        <label className="field">
          {t.wilaya}
          <select {...bind("wilaya")} className="input">
            <option value="">—</option>
            {wilayas.map((w) => (
              <option key={w.code} value={w.code}>
                {String(w.code).padStart(2, "0")} · {w.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field sm:col-span-2">
          {t.address}
          <input {...bind("address")} autoComplete="street-address" className="input" />
        </label>
        {clientType === "company" && (
          <details className="sm:col-span-2">
            <summary className="cursor-pointer text-sm text-white/60">{t.legal}</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              {(["rc", "nif", "nis", "ai"] as const).map((field) => (
                <label key={field} className="field">
                  {field.toUpperCase()}
                  <input {...bind(field)} dir="ltr" className="input" />
                </label>
              ))}
            </div>
          </details>
        )}
      </section>

      {state.error && (
        <p role="alert" className="rounded-xl bg-rose-500/15 p-3 text-sm text-rose-200">
          {state.error === "file" ? t.tooBig : state.error === "rate" ? t.rate : t.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-accent sm:justify-self-start">
        {pending ? t.sending : t.send}
      </button>
    </form>
  );
}
