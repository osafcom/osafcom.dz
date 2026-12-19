import { asc, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { suppliers } from "@/lib/db/schema";
import { formatDZD } from "@/lib/money";
import { SupplierForm } from "./fields";

export const metadata: Metadata = { title: "Fournisseurs" };

export default async function Suppliers({ searchParams }: PageProps<"/admin/fournisseurs">) {
  await requireUser();
  const rows = await db
    .select({
      s: suppliers,
      bought: sql<string>`coalesce((select sum(p.ht_cents + p.vat_cents + p.stamp_cents) from purchases p where p.supplier_id = ${suppliers.id}), 0)`,
      paid: sql<string>`coalesce((select sum(t.amount_cents) from transactions t join purchases p on p.id = t.purchase_id where p.supplier_id = ${suppliers.id} and t.status = 'confirmed' and t.direction = 'out'), 0)`,
    })
    .from(suppliers)
    .orderBy(asc(suppliers.name));
  return (
    <>
      <PageHeader title="Fournisseurs" subtitle="Ceux à qui vous achetez, et ce qui leur reste dû." />
      <Flash searchParams={searchParams} />
      {rows.length === 0 ? (
        <Card className="mb-5">
          <Empty>Aucun fournisseur pour l’instant.</Empty>
        </Card>
      ) : (
        <div className="mb-5">
          <Table head={["Fournisseur", "NIF", "Acheté", "Payé", "Reste dû"]}>
            {rows.map(({ s, bought, paid }) => (
              <tr key={s.id}>
                <td className="font-semibold">
                  <Link href={`/admin/fournisseurs/${s.id}`} className="hover:text-accent">
                    {s.name}
                  </Link>
                </td>
                <td>{s.nif}</td>
                <td>{formatDZD(Number(bought))}</td>
                <td>{formatDZD(Number(paid))}</td>
                <td className="font-semibold">{formatDZD(Math.max(0, Number(bought) - Number(paid)))}</td>
              </tr>
            ))}
          </Table>
        </div>
      )}
      <Card title="Ajouter un fournisseur">
        <SupplierForm />
      </Card>
    </>
  );
}
