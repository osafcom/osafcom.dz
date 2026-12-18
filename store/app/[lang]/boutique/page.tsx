import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductCard, ProductGrid } from "@/components/store/product-card";
import { listBrands, listCategories, listProducts, type ProductFilters } from "@/lib/catalog";
import { CONDITIONS } from "@/lib/db/schema";
import { fill, getDictionary, type Locale } from "@/lib/i18n";
import { parseDZD } from "@/lib/money";
import { categoryName } from "@/lib/product";

type Search = Record<string, string | string[] | undefined>;

const one = (search: Search, key: string) => {
  const value = search[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
};

export async function generateMetadata({ params }: PageProps<"/[lang]/boutique">): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return { title: getDictionary(lang).shop.title };
}

export default async function Shop({ params, searchParams }: PageProps<"/[lang]/boutique">) {
  const lang = (await params).lang as Locale;
  const search = (await searchParams) as Search;
  const t = getDictionary(lang);

  const sort = one(search, "tri");
  const condition = one(search, "etat");
  const filters: ProductFilters = {
    q: one(search, "q").slice(0, 80),
    category: one(search, "categorie"),
    brand: one(search, "marque"),
    min: parseDZD(one(search, "min")) ?? undefined,
    max: parseDZD(one(search, "max")) ?? undefined,
    condition: CONDITIONS.find((c) => c === condition),
    inStock: one(search, "stock") === "1",
    sort: sort === "price-asc" || sort === "price-desc" ? sort : "new",
    page: Number(one(search, "page")) || 1,
  };
  const [{ items, total, page, pages }, categories, brands] = await Promise.all([listProducts(filters), listCategories(), listBrands()]);
  const current = categories.find((c) => c.slug === filters.category);

  const href = (changes: Record<string, string>) => {
    const query = new URLSearchParams();
    for (const key of ["q", "categorie", "marque", "min", "max", "etat", "stock", "tri"]) {
      const value = key in changes ? changes[key] : one(search, key);
      if (value) query.set(key, value);
    }
    if (changes.page) query.set("page", changes.page);
    const text = query.toString();
    return `/${lang}/boutique${text ? `?${text}` : ""}`;
  };
  const active = ["q", "marque", "min", "max", "etat", "stock"].filter((k) => one(search, k)).length;

  const filterForm = (
    <form action={`/${lang}/boutique`} className="grid gap-4">
      {filters.category && <input type="hidden" name="categorie" value={filters.category} />}
      <label className="field">
        {t.nav.search}
        <input type="search" name="q" defaultValue={filters.q} placeholder={t.shop.search} className="input" />
      </label>
      {brands.length > 0 && (
        <label className="field">
          {t.shop.brand}
          <select name="marque" defaultValue={filters.brand} className="input">
            <option value="">{t.shop.allBrands}</option>
            {brands.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
      )}
      <fieldset>
        <legend className="mb-1.5 text-sm text-white/70">{t.shop.price}</legend>
        <div className="grid grid-cols-2 gap-2">
          <input name="min" inputMode="numeric" defaultValue={one(search, "min")} placeholder={t.shop.min} aria-label={t.shop.min} className="input" />
          <input name="max" inputMode="numeric" defaultValue={one(search, "max")} placeholder={t.shop.max} aria-label={t.shop.max} className="input" />
        </div>
      </fieldset>
      <label className="field">
        {t.shop.condition}
        <select name="etat" defaultValue={filters.condition ?? ""} className="input">
          <option value="">{t.shop.anyCondition}</option>
          {CONDITIONS.map((c) => (
            <option key={c} value={c}>
              {t.product.conditions[c]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        {t.shop.sort}
        <select name="tri" defaultValue={filters.sort} className="input">
          <option value="new">{t.shop.newest}</option>
          <option value="price-asc">{t.shop.priceAsc}</option>
          <option value="price-desc">{t.shop.priceDesc}</option>
        </select>
      </label>
      <label className="flex items-center gap-2.5 text-sm">
        <input type="checkbox" name="stock" value="1" defaultChecked={filters.inStock} className="size-4 accent-[#f55e11]" />
        {t.shop.inStock}
      </label>
      <button type="submit" className="btn btn-accent">
        {t.shop.apply}
      </button>
      {active > 0 && (
        <Link href={`/${lang}/boutique`} className="text-center text-sm text-white/50 hover:text-white">
          {t.shop.reset}
        </Link>
      )}
    </form>
  );

  return (
    <div className="wrap py-8 sm:py-12">
      <h1 className="display d-page">{current ? categoryName(current, lang) : t.shop.title}</h1>
      <p className="mt-2 text-sm text-white/45">{total === 1 ? t.shop.oneResult : fill(t.shop.results, { n: total })}</p>

      <nav className="-mx-1 mt-6 flex gap-2 overflow-x-auto px-1 pb-2">
        <Link href={href({ categorie: "" })} className={`btn btn-sm shrink-0 ${current ? "btn-line" : "btn-accent"}`}>
          {t.shop.all}
        </Link>
        {categories.map((c) => (
          <Link key={c.id} href={href({ categorie: c.slug })} className={`btn btn-sm shrink-0 ${c.slug === filters.category ? "btn-accent" : "btn-line"}`}>
            {categoryName(c, lang)}
          </Link>
        ))}
      </nav>

      <div className="mt-6 grid items-start gap-7 lg:grid-cols-[17rem_1fr]">
        <aside>
          <details className="panel p-4 lg:hidden">
            <summary className="flex items-center gap-2 font-semibold">
              <SlidersHorizontal className="size-4 text-accent" />
              {t.shop.filters}
              {active > 0 && <span className="rounded-full bg-accent px-2 text-xs font-bold text-night">{active}</span>}
            </summary>
            <div className="mt-4">{filterForm}</div>
          </details>
          <div className="panel sticky top-24 hidden p-5 lg:block">{filterForm}</div>
        </aside>

        <div>
          {items.length === 0 ? (
            <div className="panel grid gap-4 p-10 text-center">
              <p className="text-white/60">{t.shop.none}</p>
              <Link href={`/${lang}/devis`} className="btn btn-accent justify-self-center">
                {t.home.quote}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} lang={lang} t={t.product} icon={categories.find((c) => c.id === p.categoryId)?.icon} />
              ))}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-8 flex items-center justify-center gap-3 text-sm">
              {page > 1 && (
                <Link href={href({ page: String(page - 1) })} className="btn btn-line btn-sm">
                  <ChevronLeft className="size-4 rtl:-scale-x-100" />
                  {t.shop.previous}
                </Link>
              )}
              <span className="text-white/50">
                {page} / {pages}
              </span>
              {page < pages && (
                <Link href={href({ page: String(page + 1) })} className="btn btn-line btn-sm">
                  {t.shop.next}
                  <ChevronRight className="size-4 rtl:-scale-x-100" />
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
