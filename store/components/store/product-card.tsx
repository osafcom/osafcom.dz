import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { fill, type Dictionary, type Locale } from "@/lib/i18n";
import { formatDZD } from "@/lib/money";
import { availability, discountPercent, imageUrl, productText, toCartProduct } from "@/lib/product";
import { QuickAdd } from "./add-to-cart";
import { CategoryIcon } from "./category-icon";

export function AvailabilityTag({ stock, t }: { stock: number | null; t: Dictionary["product"] }) {
  const state = availability(stock);
  const color = state === "in" ? "bg-emerald-400" : state === "low" ? "bg-amber-400" : state === "order" ? "bg-sky-400" : "bg-rose-500";
  const label = state === "in" ? t.inStock : state === "low" ? fill(t.low, { n: stock ?? 0 }) : state === "order" ? t.onOrder : t.out;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-white/60">
      <span className={`size-1.5 rounded-full ${color}`} />
      {label}
    </span>
  );
}

export function ProductCard({ product, lang, t, icon = "box" }: { product: Product; lang: Locale; t: Dictionary["product"]; icon?: string }) {
  const off = discountPercent(product.priceCents, product.compareAtCents);
  const sellable = availability(product.stock) !== "out";
  const summary = productText(product, lang, "summary");
  return (
    <article className="product-card">
      <div className="relative aspect-[4/3] overflow-hidden bg-smoke">
        {product.images[0] ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl(product.images[0])} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center bg-[radial-gradient(circle_at_70%_20%,rgb(107_70_184/0.25),transparent_60%),radial-gradient(circle_at_20%_90%,rgb(245_94_17/0.18),transparent_55%)]">
            <CategoryIcon name={icon} className="size-14 text-white/25" />
          </div>
        )}
        <div className="absolute start-3 top-3 flex gap-1.5">
          {off && <span dir="ltr" className="label rounded-full bg-accent px-2.5 py-1 text-night">−{off}%</span>}
          {product.condition !== "new" && <span className="label rounded-full bg-night/80 px-2.5 py-1 text-white">{t.conditions[product.condition]}</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        {product.brand && <p className="label text-white/40">{product.brand}</p>}
        <h3 className="text-[0.95rem] font-semibold leading-snug">
          <Link href={`/${lang}/produit/${product.slug}`} className="after:absolute after:inset-0">
            {product.name}
          </Link>
        </h3>
        {summary && <p className="line-clamp-2 text-sm text-white/50">{summary}</p>}
        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <div>
            {off && <s className="block text-xs text-white/35">{formatDZD(product.compareAtCents!, lang)}</s>}
            <p className="text-lg font-bold">{formatDZD(product.priceCents, lang)}</p>
            <AvailabilityTag stock={product.stock} t={t} />
          </div>
          {sellable && <QuickAdd product={toCartProduct(product)} label={t.add} />}
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">{children}</div>;
}
