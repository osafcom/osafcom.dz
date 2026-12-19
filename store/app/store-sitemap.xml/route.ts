import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { locales } from "@/lib/i18n/config";
import { storeUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

/** The shop's pages; the website has its own sitemap.xml at the same domain. */
export async function GET() {
  const rows = await db
    .select({ slug: products.slug, updatedAt: products.updatedAt })
    .from(products)
    .where(and(eq(products.active, true), eq(products.kind, "product")));
  const paths = [...["/boutique", "/devis", "/suivi"].map((path) => ({ path, modified: "" })), ...rows.map((r) => ({ path: `/produit/${r.slug}`, modified: r.updatedAt.toISOString().slice(0, 10) }))];
  const urls = paths.flatMap(({ path, modified }) =>
    locales.map((locale) => `<url><loc>${encodeURI(`${storeUrl()}/${locale}${path}`)}</loc>${modified ? `<lastmod>${modified}</lastmod>` : ""}</url>`),
  );
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.join("")}</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
