import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TX_METHODS, markets } from "@/lib/db/schema";
import { TX_METHOD } from "@/lib/labels";
import { recordPast } from "./actions";

export const metadata: Metadata = { title: "Facture antérieure" };

export default async function PastInvoice({ searchParams }: PageProps<"/admin/factures/anterieure">) {
  await requireUser();
  const tenders = await db.select({ id: markets.id, title: markets.title, authority: markets.authority }).from(markets).orderBy(desc(markets.createdAt)).limit(100);
  return (
    <>
      <PageHeader title="Saisir une facture antérieure" subtitle="Une facture déjà établie sur papier, avec son numéro et sa date, pour compléter la comptabilité et les déclarations." />
      <Flash searchParams={searchParams} />
      <Card>
        <form action={recordPast} className="grid gap-3 sm:grid-cols-2">
          <label className="adm-field">
            N° sur la facture papier
            <input name="paperNumber" required className="adm-input" placeholder="2025-0001" />
          </label>
          <label className="adm-field">
            Date de la facture
            <input type="date" name="date" required className="adm-input" />
          </label>
          <label className="adm-field">
            Client
            <input name="clientName" required className="adm-input" />
          </label>
          <label className="adm-field">
            Type de client
            <select name="clientType" defaultValue="public" className="adm-input">
              <option value="public">Organisme public (marché public)</option>
              <option value="company">Entreprise</option>
              <option value="individual">Particulier</option>
            </select>
          </label>
          <label className="adm-field">
            Adresse du client
            <input name="address" className="adm-input" />
          </label>
          <label className="adm-field">
            NIF du client
            <input name="nif" className="adm-input" />
          </label>
          <label className="adm-field">
            Nature
            <select name="nature" defaultValue="services" className="adm-input">
              <option value="services">Services (TVA à l’encaissement)</option>
              <option value="goods">Marchandises</option>
            </select>
          </label>
          <label className="adm-field">
            Objet
            <input name="subject" className="adm-input" />
          </label>
          <label className="adm-field sm:col-span-2">
            Marché public (facultatif)
            <select name="marketId" className="adm-input">
              <option value="">—</option>
              {tenders.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.authority.slice(0, 40)} — {m.title.slice(0, 60)}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field sm:col-span-2">
            Lignes, une par ligne : désignation ; quantité ; unité ; prix unitaire HT ; TVA (19, 9 ou 0)
            <textarea name="lines" required rows={8} className="adm-input font-mono text-sm" placeholder={"Développement d’un site web ; 1 ; forfait ; 150000 ; 19"} />
          </label>
          <label className="adm-field">
            Encaissée le (laisser vide si impayée)
            <input type="date" name="paidOn" className="adm-input" />
          </label>
          <label className="adm-field">
            Mode d’encaissement
            <select name="method" defaultValue="bank" className="adm-input">
              {TX_METHODS.map((m) => (
                <option key={m} value={m}>
                  {TX_METHOD[m]}
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Submit className="adm-btn adm-btn-primary">Enregistrer la facture</Submit>
          </div>
        </form>
      </Card>
    </>
  );
}
