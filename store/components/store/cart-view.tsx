"use client";

import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { refreshCartAction } from "@/app/[lang]/actions";
import type { Dictionary } from "@/lib/i18n/fr";
import type { Locale } from "@/lib/i18n/config";
import { formatDZD } from "@/lib/money";
import { imageUrl } from "@/lib/product";
import { useCart } from "./cart";

export function CartView({ lang, t }: { lang: Locale; t: Dictionary["cart"] }) {
  const { lines, ready, subtotal, setQuantity, remove, replace } = useCart();
  const checked = useRef(false);

  // Prices and stock may have moved since the items were added.
  useEffect(() => {
    if (!ready || checked.current || !lines.length) return;
    checked.current = true;
    refreshCartAction(lines.map((l) => l.id)).then((fresh) => {
      if (!fresh) return;
      replace(
        lines.flatMap((line) => {
          const now = fresh.find((p) => p.id === line.id);
          if (!now || now.stock === 0) return [];
          return [{ ...now, quantity: now.stock === null ? line.quantity : Math.min(line.quantity, now.stock) }];
        }),
      );
    });
  }, [ready, lines, replace]);

  if (!ready) return <div className="h-64" />;
  if (!lines.length) {
    return (
      <div className="panel mt-8 grid place-items-center gap-4 p-14 text-center">
        <ShoppingBag className="size-12 text-white/25" />
        <p className="text-white/60">{t.empty}</p>
        <Link href={`/${lang}/boutique`} className="btn btn-accent">
          {t.browse}
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_22rem]">
      <ul className="grid gap-3">
        {lines.map((line) => (
          <li key={line.id} className="panel flex gap-4 p-3 sm:p-4">
            <div className="size-20 shrink-0 overflow-hidden rounded-xl bg-smoke sm:size-24">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {line.image && <img src={imageUrl(line.image)} alt="" className="size-full object-cover" />}
            </div>
            <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
              <div className="flex items-start justify-between gap-3">
                <Link href={`/${lang}/produit/${line.slug}`} className="font-semibold leading-snug hover:text-accent">
                  {line.name}
                </Link>
                <button type="button" onClick={() => remove(line.id)} aria-label={`${t.remove} : ${line.name}`} className="p-1 text-white/40 hover:text-rose-400">
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center rounded-full border border-white/15">
                  <button type="button" onClick={() => setQuantity(line.id, line.quantity - 1)} className="grid size-9 place-items-center" aria-label="-">
                    <Minus className="size-3.5" />
                  </button>
                  <span className="w-7 text-center text-sm font-semibold">{line.quantity}</span>
                  <button type="button" onClick={() => setQuantity(line.id, line.quantity + 1)} className="grid size-9 place-items-center" aria-label="+">
                    <Plus className="size-3.5" />
                  </button>
                </div>
                <p className="font-bold">{formatDZD(line.priceCents * line.quantity, lang)}</p>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <aside className="panel grid gap-4 p-5 lg:sticky lg:top-24">
        <div className="flex justify-between text-lg">
          <span className="text-white/65">{t.subtotal}</span>
          <strong>{formatDZD(subtotal, lang)}</strong>
        </div>
        <p className="text-sm text-white/45">{t.delivery}</p>
        <Link href={`/${lang}/commander`} className="btn btn-accent">
          {t.checkout}
        </Link>
        <Link href={`/${lang}/devis?panier=1`} className="btn btn-line">
          {t.quote}
        </Link>
      </aside>
    </div>
  );
}
