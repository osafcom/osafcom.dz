import { asc, eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { categories, products } from "@/lib/db/schema";
import { csvAmount } from "@/lib/money";

export async function GET() {
  await requireUser();
  const rows = await db
    .select({ p: products, category: categories.nameFr })
    .from(products)
    .leftJoin(categories, eq(categories.id, products.categoryId))
    .orderBy(asc(products.name));
  const csv = toCsv(
    ["name", "price", "sku", "brand", "category", "stock", "warranty", "condition", "summary", "description", "type", "unit"],
    rows.map(({ p, category }) => [p.name, csvAmount(p.priceCents), p.sku, p.brand, category, p.stock, p.warrantyMonths, p.condition, p.summaryFr, p.descriptionFr, p.kind, p.unit]),
  );
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="produits.csv"' },
  });
}
