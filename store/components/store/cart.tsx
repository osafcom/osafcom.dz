"use client";

import { Check, X } from "lucide-react";
import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

export type CartLine = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  image: string;
  stock: number | null;
  quantity: number;
};

type Cart = {
  lines: CartLine[];
  ready: boolean;
  count: number;
  subtotal: number;
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  setQuantity: (id: string, quantity: number) => void;
  remove: (id: string) => void;
  replace: (lines: CartLine[]) => void;
  clear: () => void;
};

const CartContext = createContext<Cart | null>(null);
const KEY = "osafcom-cart";

const clamp = (quantity: number, stock: number | null) =>
  Math.max(1, Math.min(Math.floor(quantity) || 1, stock === null ? 999 : Math.max(1, stock)));

function load(): CartLine[] {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(value) ? value.filter((l) => l && typeof l.id === "string" && l.quantity > 0) : [];
  } catch {
    return [];
  }
}

export function CartProvider({
  children,
  cartHref,
  labels,
}: {
  children: React.ReactNode;
  cartHref: string;
  labels: { added: string; view: string; close: string };
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);
  const [toast, setToast] = useState("");
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    setLines(load());
    setReady(true);
    const sync = (event: StorageEvent) => event.key === KEY && setLines(load());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(lines));
    } catch {
      // private mode: the cart lives for this page only
    }
  }, [lines, ready]);

  const add = useCallback((line: Omit<CartLine, "quantity">, quantity = 1) => {
    setLines((current) => {
      const existing = current.find((l) => l.id === line.id);
      if (!existing) return [...current, { ...line, quantity: clamp(quantity, line.stock) }];
      return current.map((l) => (l.id === line.id ? { ...line, quantity: clamp(l.quantity + quantity, line.stock) } : l));
    });
    setToast(line.name);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(""), 3500);
  }, []);

  const setQuantity = useCallback((id: string, quantity: number) => {
    setLines((current) => current.map((l) => (l.id === id ? { ...l, quantity: clamp(quantity, l.stock) } : l)));
  }, []);
  const remove = useCallback((id: string) => setLines((current) => current.filter((l) => l.id !== id)), []);
  const replace = useCallback((next: CartLine[]) => setLines(next), []);
  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<Cart>(
    () => ({
      lines,
      ready,
      count: lines.reduce((sum, l) => sum + l.quantity, 0),
      subtotal: lines.reduce((sum, l) => sum + l.quantity * l.priceCents, 0),
      add,
      setQuantity,
      remove,
      replace,
      clear,
    }),
    [lines, ready, add, setQuantity, remove, replace, clear],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex justify-center px-4 md:bottom-6">
        {toast && (
          <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full border border-white/10 bg-smoke py-2 ps-3 pe-2 text-sm shadow-2xl">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent text-night">
              <Check className="size-4" />
            </span>
            <span className="truncate">
              <span className="text-white/60">{labels.added} : </span>
              {toast}
            </span>
            <Link href={cartHref} className="btn btn-accent btn-sm shrink-0" onClick={() => setToast("")}>
              {labels.view}
            </Link>
            <button type="button" aria-label={labels.close} onClick={() => setToast("")} className="p-1 text-white/50 hover:text-white">
              <X className="size-4" />
            </button>
          </div>
        )}
      </div>
    </CartContext.Provider>
  );
}

export function useCart(): Cart {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart needs CartProvider");
  return cart;
}
