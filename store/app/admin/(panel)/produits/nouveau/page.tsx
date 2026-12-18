import type { Metadata } from "next";
import Link from "next/link";
import { ProductForm } from "@/components/admin/product-form";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Nouveau produit" };

export default async function NewProduct({ searchParams }: PageProps<"/admin/produits/nouveau">) {
  await requireUser();
  return (
    <>
      <PageHeader title="Nouveau produit">
        <Link href="/admin/produits" className="adm-btn">
          Retour
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <ProductForm />
    </>
  );
}
