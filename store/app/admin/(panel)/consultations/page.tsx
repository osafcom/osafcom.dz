import { asc, desc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { consultations, markets } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { createConsultation } from "./actions";

export const metadata: Metadata = { title: "Comparaisons d’offres" };

export default async function Consultations({ searchParams }: PageProps<"/admin/consultations">) {
  await requireUser();
  const { marche } = await searchParams;
  const [rows, marketList] = await Promise.all([
    db.select({ c: consultations, offers: sql<string>`(select count(*) from offers o where o.consultation_id = ${consultations.id})` }).from(consultations).orderBy(desc(consultations.createdAt)),
    db.select({ id: markets.id, title: markets.title }).from(markets).orderBy(asc(markets.title)),
  ]);
  return (
    <>
      <PageHeader title="Comparaisons d’offres" subtitle="Demandez des prix à plusieurs fournisseurs et comparez-les ligne par ligne." />
      <Flash searchParams={searchParams} />
      {rows.length > 0 && (
        <div className="mb-5">
          <Table head={["Besoin", "Lignes", "Offres", "Créée le"]}>
            {rows.map(({ c, offers }) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/admin/consultations/${c.id}`} className="font-semibold hover:text-accent">
                    {c.title}
                  </Link>
                </td>
                <td>{c.lines.length}</td>
                <td>{offers}</td>
                <td>{formatDate(c.createdAt)}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
      <Card title="Nouvelle comparaison">
        {rows.length === 0 && <Empty>Créez la première : la liste du matériel à acheter.</Empty>}
        <form action={createConsultation} className="grid gap-3">
          <label className="adm-field">
            Besoin
            <input name="title" required className="adm-input" placeholder="Matériel pour un marché" />
          </label>
          <label className="adm-field">
            Lignes : désignation ; quantité ; unité
            <textarea name="lines" rows={6} required className="adm-input font-mono text-sm" placeholder={"Ordinateur portable i5 ; 10 ; U\nImprimante laser ; 2 ; U"} />
          </label>
          <label className="adm-field">
            Marché concerné
            <select name="marketId" defaultValue={typeof marche === "string" ? marche : ""} className="adm-input">
              <option value="">—</option>
              {marketList.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title.slice(0, 80)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <Submit className="adm-btn adm-btn-primary">Créer</Submit>
          </div>
        </form>
      </Card>
    </>
  );
}
