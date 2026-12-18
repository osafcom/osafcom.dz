import type { MetadataRoute } from "next";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { locales } from "@/lib/i18n/config";
import { storeUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const rows = await db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.active, true));
  const paths = [
    ...["", "/boutique", "/devis", "/suivi"].map((path) => ({ path, lastModified: undefined as Date | undefined })),
    ...rows.map((r) => ({ path: `/produit/${r.slug}`, lastModified: r.updatedAt })),
  ];
  return paths.flatMap(({ path, lastModified }) =>
    locales.map((locale) => ({ url: `${storeUrl()}/${locale}${path}`, lastModified })),
  );
}
