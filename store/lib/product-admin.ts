import "server-only";
import { and, eq, ne, or, sql } from "drizzle-orm";
import { db } from "./db";
import { CONDITIONS, categories, products } from "./db/schema";
import { parseDZD } from "./money";
import { slugify } from "./text";

export async function uniqueSlug(table: typeof products | typeof categories, base: string, exceptId?: string): Promise<string> {
  const root = slugify(base);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? root : `${root}-${i}`;
    const [taken] = await db
      .select({ id: table.id })
      .from(table)
      .where(and(eq(table.slug, slug), exceptId ? ne(table.id, exceptId) : undefined))
      .limit(1);
    if (!taken) return slug;
  }
}

/** Finds a category by name or slug, creating it when it does not exist yet. */
export async function categoryIdFor(name: string): Promise<string | null> {
  const value = name.trim();
  if (!value) return null;
  const [found] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(or(eq(categories.slug, slugify(value)), sql`lower(${categories.nameFr}) = lower(${value})`))
    .limit(1);
  if (found) return found.id;
  const [created] = await db
    .insert(categories)
    .values({ slug: await uniqueSlug(categories, value), nameFr: value })
    .returning({ id: categories.id });
  return created.id;
}

const conditionFrom = (value: string) => {
  const v = slugify(value);
  if (v.startsWith("recond") || v.startsWith("refurb")) return "refurbished";
  if (v.startsWith("occas") || v === "used") return "used";
  return CONDITIONS.find((c) => c === v) ?? "new";
};

/**
 * Creates or updates products from spreadsheet rows. A row whose sku already exists
 * updates that product, and only the columns the file actually fills.
 */
export async function importProductRows(rows: Record<string, string>[]): Promise<number> {
  let imported = 0;
  for (const row of rows.slice(0, 2000)) {
    const name = (row.name || row.nom || row.designation || "").slice(0, 200);
    const price = parseDZD(row.price || row.prix || "");
    const sku = (row.sku || row.reference || row.ref || "").slice(0, 80) || null;
    const [existing] = sku ? await db.select({ id: products.id }).from(products).where(eq(products.sku, sku)) : [];
    if (!existing && (!name || price === null)) continue;

    const stockText = row.stock ?? row.quantite ?? "";
    const warranty = row.warranty ?? row.garantie ?? "";
    const category = row.category || row.categorie || "";
    const values = {
      ...(name && { name }),
      ...(price !== null && { priceCents: price }),
      ...(row.brand || row.marque ? { brand: (row.brand || row.marque).slice(0, 80) } : {}),
      ...(category && { categoryId: await categoryIdFor(category) }),
      ...(/^\d+$/.test(stockText) && { stock: Number(stockText) }),
      ...(/^\d+$/.test(warranty) && { warrantyMonths: Number(warranty) }),
      ...(row.condition || row.etat ? { condition: conditionFrom(row.condition || row.etat) } : {}),
      ...(row.summary || row.resume ? { summaryFr: (row.summary || row.resume).slice(0, 300) } : {}),
      ...(row.description ? { descriptionFr: row.description.slice(0, 8000) } : {}),
      ...(row.type || row.genre ? { kind: (row.type || row.genre).toLowerCase().startsWith("serv") ? ("service" as const) : ("product" as const) } : {}),
      ...(row.unit || row.unite ? { unit: (row.unit || row.unite).slice(0, 30) } : {}),
    };
    if (existing) {
      await db
        .update(products)
        .set({ ...values, updatedAt: new Date() })
        .where(eq(products.id, existing.id));
    } else {
      await db.insert(products).values({ ...values, name, priceCents: price!, sku, slug: await uniqueSlug(products, name) });
    }
    imported++;
  }
  return imported;
}
