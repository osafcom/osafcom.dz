import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { createMarket } from "../actions";
import { BasicsFields } from "../basics";

export const metadata: Metadata = { title: "Nouvel appel d’offres" };

export default async function NewMarket({ searchParams }: PageProps<"/admin/marches/nouveau">) {
  await requireUser();
  return (
    <>
      <PageHeader title="Nouvel appel d’offres" subtitle="Une liste de pièces à préparer est créée automatiquement." />
      <Flash searchParams={searchParams} />
      <Card>
        <form action={createMarket} className="grid gap-3 sm:grid-cols-2">
          <BasicsFields />
          <div className="sm:col-span-2">
            <Submit className="adm-btn adm-btn-primary">Créer le suivi</Submit>
          </div>
        </form>
      </Card>
    </>
  );
}
