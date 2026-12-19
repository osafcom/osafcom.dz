import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { purchases, suppliers } from "@/lib/db/schema";
import { formatDate, isUuid } from "@/lib/forms";
import { formatDZD } from "@/lib/money";
import { SupplierForm } from "../fields";

export const metadata: Metadata = { title: "Fournisseur" };

export default async function SupplierPage({ params, searchParams }: PageProps<"/admin/fournisseurs/[id]">) {
  await requireUser();
  const { id } = await params;
  const [supplier] = isUuid(id) ? await db.select().from(suppliers).where(eq(suppliers.id, id)) : [];
  if (!supplier) notFound();
  const bought = await db.select().from(purchases).where(eq(purchases.supplierId, id)).orderBy(desc(purchases.date));
  return (
    <>
      <PageHeader title={supplier.name} subtitle={`${bought.length} achat(s)`} />
      <Flash searchParams={searchParams} />
      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Achats">
          {bought.length === 0 ? (
            <Empty>Aucun achat.</Empty>
          ) : (
            <ul className="divide-y divide-black/5 text-sm">
              {bought.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 py-2">
                  <Link href={`/admin/achats/${p.id}`} className="hover:text-accent">
                    {formatDate(p.date)} · {p.label}
                  </Link>
                  <strong>{formatDZD(p.htCents + p.vatCents + p.stampCents)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Fiche">
          <SupplierForm supplier={supplier} />
        </Card>
      </div>
    </>
  );
}
