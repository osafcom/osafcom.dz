import "server-only";
import { and, asc, count, desc, eq, gt, gte, ilike, inArray, lte, ne, or, sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db } from "./db";
import { CONDITIONS, categories, products } from "./db/schema";

export type Product = typeof products.$inferSelect;
export type Category = typeof categories.$inferSelect;

export const PAGE_SIZE = 24;

export type ProductFilters = {
  q?: string;
  category?: string;
  brand?: string;
  min?: number; // centimes
  max?: number; // centimes
  condition?: (typeof CONDITIONS)[number];
  inStock?: boolean;
  sort?: "new" | "price-asc" | "price-desc";
  page?: number;
};

const escapeLike = (value: string) => value.replace(/[\\%_]/g, "\\$&");

/** Every word must appear somewhere in the name, brand, reference or summaries. */
export function searchCondition(q: string): SQL | undefined {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 6);
  if (!words.length) return undefined;
  return and(
    ...words.map((word) => {
      const like = `%${escapeLike(word)}%`;
      return or(
        ilike(products.name, like),
        ilike(products.brand, like),
        ilike(products.sku, like),
        ilike(products.summaryFr, like),
        ilike(products.summaryAr, like),
        ilike(products.summaryEn, like),
      );
    }),
  );
}

export async function listProducts(filters: ProductFilters) {
  const where = and(
    eq(products.active, true),
    eq(products.kind, "product"),
    filters.q ? searchCondition(filters.q) : undefined,
    filters.category ? eq(categories.slug, filters.category) : undefined,
    filters.brand ? eq(products.brand, filters.brand) : undefined,
    filters.min != null ? gte(products.priceCents, filters.min) : undefined,
    filters.max != null ? lte(products.priceCents, filters.max) : undefined,
    filters.condition ? eq(products.condition, filters.condition) : undefined,
    filters.inStock ? gt(products.stock, 0) : undefined,
  );
  const order =
    filters.sort === "price-asc"
      ? asc(products.priceCents)
      : filters.sort === "price-desc"
        ? desc(products.priceCents)
        : desc(products.createdAt);

  const [{ total }] = await db
    .select({ total: count() })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(Math.max(1, filters.page ?? 1), pages);
  const rows = await db
    .select({ product: products })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(where)
    .orderBy(order, asc(products.id))
    .limit(PAGE_SIZE)
    .offset((page - 1) * PAGE_SIZE);
  return { items: rows.map((r) => r.product), total, page, pages };
}

export const listCategories = cache(() =>
  db
    .select({
      id: categories.id,
      slug: categories.slug,
      nameFr: categories.nameFr,
      nameAr: categories.nameAr,
      nameEn: categories.nameEn,
      icon: categories.icon,
      position: categories.position,
      count: sql<number>`count(${products.id})::int`,
    })
    .from(categories)
    .leftJoin(products, and(eq(products.categoryId, categories.id), eq(products.active, true), eq(products.kind, "product")))
    .groupBy(categories.id)
    .orderBy(asc(categories.position), asc(categories.nameFr)),
);

export async function listBrands(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ brand: products.brand })
    .from(products)
    .where(and(eq(products.active, true), eq(products.kind, "product"), ne(products.brand, "")))
    .orderBy(asc(products.brand));
  return rows.map((r) => r.brand);
}

export const getProductBySlug = cache(async (slug: string) => {
  const [row] = await db
    .select({ product: products, category: categories })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .where(and(eq(products.slug, slug), eq(products.active, true)));
  return row ?? null;
});

export function getActiveByIds(ids: string[]) {
  if (!ids.length) return Promise.resolve([]);
  return db
    .select()
    .from(products)
    .where(and(inArray(products.id, ids), eq(products.active, true)));
}

export const featuredProducts = (limit = 8) =>
  db
    .select()
    .from(products)
    .where(and(eq(products.active, true), eq(products.kind, "product"), eq(products.featured, true)))
    .orderBy(desc(products.updatedAt))
    .limit(limit);

export const latestProducts = (limit = 8) =>
  db.select().from(products).where(and(eq(products.active, true), eq(products.kind, "product"))).orderBy(desc(products.createdAt)).limit(limit);

export function relatedProducts(product: Pick<Product, "id" | "categoryId">, limit = 4) {
  return db
    .select()
    .from(products)
    .where(
      and(
        eq(products.active, true),
        ne(products.id, product.id),
        product.categoryId ? eq(products.categoryId, product.categoryId) : undefined,
      ),
    )
    .orderBy(desc(products.featured), desc(products.createdAt))
    .limit(limit);
}

/** What the quote page offers: every active service, and products matching a search. */
export const listServices = () =>
  db
    .select()
    .from(products)
    .where(and(eq(products.active, true), eq(products.kind, "service")))
    .orderBy(desc(products.featured), asc(products.name));

export async function searchForQuote(q: string) {
  const rows = await db
    .select({ id: products.id, name: products.name, brand: products.brand, priceCents: products.priceCents, images: products.images })
    .from(products)
    // Services are offered as cards on the page: this search is for goods.
    .where(and(eq(products.active, true), eq(products.kind, "product"), searchCondition(q)))
    .orderBy(asc(products.name))
    .limit(8);
  return rows.map(({ images, ...row }) => ({ ...row, image: images[0] ?? "" }));
}

/** Whether the quote page has any goods to search. */
export async function hasProducts(): Promise<boolean> {
  const [row] = await db.select({ id: products.id }).from(products).where(and(eq(products.active, true), eq(products.kind, "product"))).limit(1);
  return !!row;
}
