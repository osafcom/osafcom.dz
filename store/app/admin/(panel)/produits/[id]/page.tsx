import { eq } from "drizzle-orm";
import { ExternalLink, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { ProductForm } from "@/components/admin/product-form";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { products } from "@/lib/db/schema";
import { isUuid } from "@/lib/forms";
import { storeUrl } from "@/lib/site";
import { deleteProduct } from "../actions";
import { OneProductStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Produit" };

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/produits/[id]">) {
  await requireUser();
  const { id } = await params;
  const [product] = isUuid(id) ? await db.select().from(products).where(eq(products.id, id)) : [];
  if (!product) notFound();

  return (
    <>
      <PageHeader title={product.name} subtitle={product.erpId ? "Lié à SYS Capital" : undefined}>
        <Link href={`/admin/produits?type=${product.kind}`} className="adm-btn">
          Retour
        </Link>
        {product.active && (
          <a href={`${storeUrl()}/fr/produit/${product.slug}`} target="_blank" rel="noopener" className="adm-btn">
            <ExternalLink className="size-4" />
            Voir
          </a>
        )}
        <form action={deleteProduct}>
          <input type="hidden" name="id" value={product.id} />
          <Submit className="adm-btn adm-btn-danger" confirm={`Supprimer définitivement « ${product.name} » et ses photos ? Les commandes passées gardent son nom et son prix.`}>
            <Trash2 className="size-4" />
            Supprimer
          </Submit>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OneProductStats productId={product.id} />
      <ProductForm key={product.updatedAt.getTime()} product={product} />
    </>
  );
}
