"use client";

import { Check, CheckCircle2, Download, Minus, Package, Plus, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { quoteRequestAction, searchCatalogAction, type QuoteState } from "@/app/[lang]/actions";
import { QuantityInput } from "@/components/quantity-input";
import type { Locale } from "@/lib/i18n/config";
import type { Dictionary } from "@/lib/i18n/fr";
import { formatDZD } from "@/lib/money";
import { imageUrl } from "@/lib/product";
import { useCart } from "./cart";

type Item = { productId: string; name: string; quantity: number };
type Service = { id: string; name: string; summary: string; unit: string };
type Found = { id: string; name: string; brand: string; priceCents: number; image: string };

const FIELDS = ["name", "company", "phone", "email", "wilaya", "address", "legalForm", "activity", "rc", "nif", "nis", "ai", "message"] as const;
type Field = (typeof FIELDS)[number];

export function QuoteBuilder({
  lang,
  t,
  services,
  initialItems,
  fromCart,
  searchable,
  wilayas,
}: {
  lang: Locale;
  t: Dictionary["quote"];
  services: Service[];
  initialItems: Item[];
  fromCart: boolean;
  searchable: boolean;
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
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);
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

  const selected = (productId: string) => items.find((i) => i.productId === productId);
  const add = (productId: string, name: string) => {
    setItems((list) => (list.some((i) => i.productId === productId) ? list.map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + 1 } : i)) : [...list, { productId, name, quantity: 1 }]));
  };
  const setQuantity = (productId: string, quantity: number) =>
    setItems((list) => (quantity < 1 ? list.filter((i) => i.productId !== productId) : list.map((i) => (i.productId === productId ? { ...i, quantity: Math.min(9999, quantity) } : i))));

  // The list closes when the visitor touches anything else.
  useEffect(() => {
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, []);

  const pick = (found: Found) => {
    add(found.id, found.name);
    setQuery("");
    setOpen(false);
  };
  const onSearchKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.preventDefault();
    if (e.key === "Escape") setOpen(false);
    if (!results?.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setOpen(true);
      setActive((i) => (i + (e.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
    }
    if (e.key === "Enter" && open) pick(results[Math.min(active, results.length - 1)]);
  };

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
            <p className="label text-white/45">{t.services}</p>
            <p className="mb-2 text-xs text-white/45">{t.serviceHint}</p>
            <ul className="grid gap-2 sm:grid-cols-2">
              {services.map((s) => {
                const on = !!selected(s.id);
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => (on ? setQuantity(s.id, 0) : add(s.id, s.name))}
                      className={`flex h-full w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors ${on ? "border-accent bg-accent/10" : "border-white/10 hover:border-accent/60"}`}
                    >
                      <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${on ? "bg-accent text-night" : "border border-white/25 text-accent"}`}>
                        {on ? <Check className="size-3.5" /> : <Plus className="size-3.5" />}
                      </span>
                      <span>
                        <span className="block font-semibold">{s.name}</span>
                        {s.summary && <span className="mt-0.5 block text-xs text-white/50">{s.summary}</span>}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {searchable && (
          <div ref={box} className="relative">
            <Search className="pointer-events-none absolute start-3.5 top-3.5 size-4 text-white/40" />
            <input
              type="search"
              role="combobox"
              aria-expanded={open && !!results}
              aria-controls="quote-results"
              aria-autocomplete="list"
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setOpen(true);
                setActive(0);
              }}
              onFocus={() => setOpen(true)}
              onKeyDown={onSearchKey}
              placeholder={t.search}
              aria-label={t.search}
              className="input !ps-10"
            />
            {open && results && (
              <ul id="quote-results" role="listbox" className="absolute z-20 mt-1 max-h-80 w-full overflow-y-auto rounded-xl border border-white/15 bg-coal p-1 shadow-2xl">
                {results.length === 0 && <li className="p-3 text-sm text-white/50">{t.noResult}</li>}
                {results.map((r, i) => {
                  const picked = selected(r.id);
                  return (
                    <li key={r.id} role="option" aria-selected={i === active}>
                      <button type="button" onClick={() => pick(r)} onPointerEnter={() => setActive(i)} className={`flex w-full items-center gap-3 rounded-lg px-2 py-2 text-start text-sm ${i === active ? "bg-white/10" : ""}`}>
                        {r.image ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={imageUrl(r.image)} alt="" className="size-11 shrink-0 rounded-md bg-white object-contain p-0.5" />
                        ) : (
                          <span className="grid size-11 shrink-0 place-items-center rounded-md bg-white/5 text-white/30">
                            <Package className="size-5" />
                          </span>
                        )}
                        <span className="min-w-0 flex-1">
                          <span className="line-clamp-2 font-medium">{r.name}</span>
                          <span className="block text-xs text-white/45">
                            {[r.brand, r.priceCents ? formatDZD(r.priceCents) : ""].filter(Boolean).join(" · ")}
                          </span>
                        </span>
                        {picked ? (
                          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-accent">
                            <Check className="size-3.5" />
                            {t.added} ×{picked.quantity}
                          </span>
                        ) : (
                          <Plus className="size-4 shrink-0 text-accent" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        {items.length === 0 ? (
          <p className="text-sm text-white/45">{t.empty}</p>
        ) : (
          <div>
            <p className="label mb-1 text-white/45" aria-live="polite">
              {t.selection} ({items.length})
            </p>
            <ul className="divide-y divide-white/10 rounded-xl border border-white/10 px-3">
              {items.map((item) => (
                <li key={item.productId} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                  <span className="min-w-0 flex-1 basis-40 text-sm">
                    {item.name}
                    {services.some((s) => s.id === item.productId) && <span className="ms-2 rounded-full border border-white/15 px-2 py-0.5 text-[0.65rem] text-white/50">{t.service}</span>}
                  </span>
                  <span className="ms-auto flex items-center gap-1 rounded-full border border-white/15 p-1">
                    <button type="button" onClick={() => setQuantity(item.productId, item.quantity - 1)} aria-label={item.quantity > 1 ? `${t.quantity} -` : t.remove} className="grid size-9 place-items-center rounded-full hover:bg-white/10">
                      {item.quantity > 1 ? <Minus className="size-3.5" /> : <Trash2 className="size-3.5 text-white/50" />}
                    </button>
                    <QuantityInput value={item.quantity} onChange={(n) => setQuantity(item.productId, n)} aria-label={t.quantity} className="w-12 bg-transparent text-center text-sm outline-none" />
                    <button type="button" onClick={() => setQuantity(item.productId, item.quantity + 1)} aria-label={`${t.quantity} +`} className="grid size-9 place-items-center rounded-full hover:bg-white/10">
                      <Plus className="size-3.5" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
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
              {(["legalForm", "activity"] as const).map((field) => (
                <label key={field} className="field">
                  {t[field]}
                  <input {...bind(field)} className="input" />
                </label>
              ))}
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
