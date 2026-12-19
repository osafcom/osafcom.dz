"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { decodeCsv, parseCsv } from "@/lib/csv";
import { db } from "@/lib/db";
import { CONDITIONS, PRODUCT_KINDS, TAX_TYPES, categories, products } from "@/lib/db/schema";
import { amount, int, isUuid, oneOf, parseSpecs, str, uuidOrNull } from "@/lib/forms";
import { deleteImage, saveImage } from "@/lib/media";
import { importProductRows, uniqueSlug } from "@/lib/product-admin";

const isUniqueViolation = (error: unknown) => {
  const e = error as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
};

export async function saveProduct(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const editing = isUuid(id);
  const back = editing ? `/admin/produits/${id}` : "/admin/produits/nouveau";

  const name = str(form, "name", 200);
  const price = amount(form, "price");
  if (!name) redirect(`${back}?flash=invalid`);
  if (price === null) redirect(`${back}?flash=price`);
  const [existing] = editing ? await db.select().from(products).where(eq(products.id, id)) : [];
  if (editing && !existing) redirect("/admin/produits");

  const removed = new Set(form.getAll("remove").map(String));
  let images = (existing?.images ?? []).filter((image) => !removed.has(image));
  const added: string[] = [];
  try {
    for (const file of form.getAll("images")) {
      if (file instanceof File && file.size > 0 && images.length + added.length < 10) added.push(await saveImage(file));
    }
  } catch {
    await Promise.all(added.map(deleteImage));
    redirect(`${back}?flash=image`);
  }
  images = [...images, ...added];
  const cover = str(form, "cover");
  if (images.includes(cover)) images = [cover, ...images.filter((i) => i !== cover)];

  const stock = str(form, "stock");
  const values = {
    name,
    slug: await uniqueSlug(products, str(form, "slug", 100) || name, existing?.id),
    sku: str(form, "sku", 80) || null,
    brand: str(form, "brand", 80),
    categoryId: uuidOrNull(form, "categoryId"),
    summaryFr: str(form, "summaryFr", 300),
    summaryAr: str(form, "summaryAr", 300),
    summaryEn: str(form, "summaryEn", 300),
    descriptionFr: str(form, "descriptionFr", 8000),
    descriptionAr: str(form, "descriptionAr", 8000),
    descriptionEn: str(form, "descriptionEn", 8000),
    kind: oneOf(form, "kind", PRODUCT_KINDS, "product"),
    unit: str(form, "unit", 30) || "unité",
    nameAr: str(form, "nameAr", 200),
    nameEn: str(form, "nameEn", 200),
    specs: parseSpecs(str(form, "specs", 6000)),
    priceCents: price!,
    compareAtCents: amount(form, "compareAt"),
    taxType: oneOf(form, "taxType", TAX_TYPES, "TVA_19"),
    condition: oneOf(form, "condition", CONDITIONS, "new"),
    warrantyMonths: int(form, "warrantyMonths", 0, 0, 120),
    stock: stock === "" ? null : int(form, "stock", 0, 0, 1_000_000),
    images,
    featured: form.get("featured") === "on",
    active: form.get("active") === "on",
    updatedAt: new Date(),
  };

  let savedId = existing?.id;
  try {
    if (existing) await db.update(products).set(values).where(eq(products.id, existing.id));
    else [{ id: savedId }] = await db.insert(products).values(values).returning({ id: products.id });
  } catch (error) {
    await Promise.all(added.map(deleteImage));
    if (isUniqueViolation(error)) redirect(`${back}?flash=duplicate`);
    throw error;
  }
  await Promise.all((existing?.images ?? []).filter((i) => removed.has(i)).map(deleteImage));
  redirect(`/admin/produits/${savedId}?flash=${existing ? "saved" : "created"}`);
}

export async function deleteProduct(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) {
    const [gone] = await db.delete(products).where(eq(products.id, id)).returning({ images: products.images });
    await Promise.all((gone?.images ?? []).map(deleteImage));
  }
  redirect("/admin/produits?flash=deleted");
}

export async function importCsv(form: FormData) {
  await requireUser();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size || file.size > 4_000_000) redirect("/admin/produits?flash=csv");
  const rows = parseCsv(decodeCsv(await (file as File).arrayBuffer()));
  const n = rows.length ? await importProductRows(rows) : 0;
  redirect(n ? `/admin/produits?flash=imported&n=${n}` : "/admin/produits?flash=csv");
}

export async function saveCategory(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const nameFr = str(form, "nameFr", 80);
  if (!nameFr) redirect("/admin/categories?flash=invalid");
  const values = {
    nameFr,
    nameAr: str(form, "nameAr", 80),
    nameEn: str(form, "nameEn", 80),
    icon: str(form, "icon", 30) || "box",
    position: int(form, "position", 0, 0, 999),
  };
  if (isUuid(id)) await db.update(categories).set(values).where(eq(categories.id, id));
  else await db.insert(categories).values({ ...values, slug: await uniqueSlug(categories, nameFr) });
  redirect(`/admin/categories?flash=${isUuid(id) ? "saved" : "created"}`);
}

export async function deleteCategory(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.delete(categories).where(eq(categories.id, id));
  redirect("/admin/categories?flash=deleted");
}
