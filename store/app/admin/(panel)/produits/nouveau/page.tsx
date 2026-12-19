import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProduct({ searchParams }: PageProps<"/admin/produits/nouveau">) {
  await requireUser();
  const kind = (await searchParams).type === "service" ? "service" : "product";
  return (
    <>
      <PageHeader title={kind === "service" ? "Nouveau service" : "Nouveau produit"}>
        <Link href={`/admin/produits?type=${kind}`} className="adm-btn">
          Retour
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <ProductForm kind={kind} />
    </>
  );
}
