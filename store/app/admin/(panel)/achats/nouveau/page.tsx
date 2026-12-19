import type { Metadata } from "next";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { PurchaseForm } from "../form";

export const metadata: Metadata = { title: "Nouvel achat" };

export default async function NewPurchase({ searchParams }: PageProps<"/admin/achats/nouveau">) {
  await requireUser();
  const { marche } = await searchParams;
  return (
    <>
      <PageHeader title="Nouvel achat" subtitle="La TVA des marchandises se déduit à la date de la facture, celle des services au paiement." />
      <Flash searchParams={searchParams} />
      <PurchaseForm marketId={typeof marche === "string" ? marche : undefined} />
    </>
  );
}
