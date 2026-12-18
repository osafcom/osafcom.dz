"use client";

import { Check, Minus, Plus, ShoppingBag } from "lucide-react";
import { useState } from "react";
import { useCart, type CartLine } from "./cart";

export type CartProduct = Omit<CartLine, "quantity">;

/** Small round button on product cards. */
export function QuickAdd({ product, label }: { product: CartProduct; label: string }) {
  const { add } = useCart();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={`${label} : ${product.name}`}
      title={label}
      onClick={() => {
        add(product);
        setDone(true);
        window.setTimeout(() => setDone(false), 1500);
      }}
      className="relative z-10 grid size-10 shrink-0 place-items-center rounded-full bg-white/10 text-white transition-colors hover:bg-accent hover:text-night"
    >
      {done ? <Check className="size-4" /> : <Plus className="size-4" />}
    </button>
  );
}

export function AddToCart({ product, labels }: { product: CartProduct; labels: { add: string; quantity: string } }) {
  const { add } = useCart();
  const [quantity, setQuantity] = useState(1);
  const max = product.stock ?? 999;
  const step = (delta: number) => setQuantity((q) => Math.max(1, Math.min(max, q + delta)));
  return (
    <div className="flex flex-wrap gap-3">
      <div className="flex items-center rounded-full border border-white/15" role="group" aria-label={labels.quantity}>
        <button type="button" onClick={() => step(-1)} className="grid size-12 place-items-center" aria-label="-">
          <Minus className="size-4" />
        </button>
        <span className="w-8 text-center font-semibold" aria-live="polite">
          {quantity}
        </span>
        <button type="button" onClick={() => step(1)} className="grid size-12 place-items-center" aria-label="+">
          <Plus className="size-4" />
        </button>
      </div>
      <button type="button" className="btn btn-accent flex-1 sm:flex-none sm:px-10" onClick={() => add(product, quantity)}>
        <ShoppingBag className="size-4" />
        {labels.add}
      </button>
    </div>
  );
}
