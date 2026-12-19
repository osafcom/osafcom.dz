import { Search, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { searchClients } from "@/lib/clients";
import { formatDate } from "@/lib/forms";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { addClient } from "./actions";
import { ClientStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  await requireUser();
  const q = String((await searchParams).q ?? "").slice(0, 80);
  const rows = await searchClients(q, 200);
  return (
    <>
      <PageHeader title="Clients" subtitle="Créés avec chaque demande de devis et commande.">
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Nom, téléphone, e-mail" aria-label="Rechercher" className="adm-input !w-56" />
          <button type="submit" className="adm-btn">
            <Search className="size-4" />
          </button>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <ClientStats />

      <details className="adm-card mb-5 p-4">
        <summary className="flex cursor-pointer items-center gap-2 font-semibold">
          <UserPlus className="size-4 text-accent" />
          Ajouter un client
        </summary>
        <form action={addClient} className="mt-3 grid gap-3 sm:grid-cols-4">
          <input name="company" placeholder="Entreprise (facultatif)" aria-label="Entreprise" className="adm-input" />
          <input name="name" placeholder="Nom" aria-label="Nom" className="adm-input" />
          <input name="phone" placeholder="Téléphone" aria-label="Téléphone" className="adm-input" />
          <input name="email" type="email" placeholder="E-mail" aria-label="E-mail" className="adm-input" />
          <Submit className="adm-btn adm-btn-primary sm:justify-self-start">Ajouter</Submit>
        </form>
      </details>

      {rows.length === 0 ? (
        <Card>
          <Empty>Aucun client.</Empty>
        </Card>
      ) : (
        <Table head={["Client", "Contact", "Téléphone", "Wilaya", "Mis à jour"]}>
          {rows.map((c) => (
            <tr key={c.id}>
              <td>
                <Link href={`/admin/clients/${c.id}`} className="font-semibold hover:text-accent">
                  {c.name}
                </Link>
              </td>
              <td>{c.contactName || c.email || "—"}</td>
              <td className="whitespace-nowrap">{c.phone ? <a href={`tel:${c.phone}`}>{displayPhone(c.phone)}</a> : "—"}</td>
              <td>{wilayas.find((w) => w.code === c.wilaya)?.fr ?? "—"}</td>
              <td className="whitespace-nowrap">{formatDate(c.updatedAt)}</td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
