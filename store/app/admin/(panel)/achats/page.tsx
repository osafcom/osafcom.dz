import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Empty, Flash, PageHeader, Stat, Table } from "@/components/admin/ui";
import { ACCOUNTS } from "@/lib/accounting/chart";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { purchases, suppliers } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { PROOF } from "@/lib/labels";
import { formatDZD } from "@/lib/money";

export const metadata: Metadata = { title: "Achats" };

export default async function Purchases({ searchParams }: PageProps<"/admin/achats">) {
  await requireUser();
  const current = Number(today().slice(0, 4));
  const year = Number((await searchParams).annee) || current;
  const rows = await db
    .select({ p: purchases, supplier: suppliers.name, paid: sql<string>`coalesce((select sum(t.amount_cents) from transactions t where t.purchase_id = ${purchases.id} and t.status = 'confirmed' and t.direction = 'out'), 0)` })
    .from(purchases)
    .leftJoin(suppliers, eq(suppliers.id, purchases.supplierId))
    .where(and(gte(purchases.date, `${year}-01-01`), lte(purchases.date, `${year}-12-31`)))
    .orderBy(desc(purchases.date));
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((s, r) => s + f(r), 0);
  const total = (r: (typeof rows)[number]) => r.p.htCents + r.p.vatCents + r.p.stampCents;
  return (
    <>
      <PageHeader title="Achats et dépenses" subtitle="Factures fournisseurs : elles alimentent la TVA déductible, le TCR et le bilan.">
        {[current - 1, current].map((y) => (
          <Link key={y} href={`/admin/achats?annee=${y}`} className={`adm-btn ${y === year ? "adm-btn-dark" : ""}`}>
            {y}
          </Link>
        ))}
        <Link href="/admin/achats/nouveau" className="adm-btn adm-btn-primary">
          <Plus className="size-4" />
          Nouvel achat
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat label={`Achats ${year} HT`} value={formatDZD(sum((r) => r.p.htCents))} hint={`${rows.length} facture(s)`} />
        <Stat label="TVA sur achats" value={formatDZD(sum((r) => (r.p.deductible ? r.p.vatCents : 0)))} hint="déductible" />
        <Stat label="Sans facture ni acte" value={formatDZD(sum((r) => (r.p.proof === "invoice" || r.p.proof === "deed" ? 0 : total(r))))} hint="non déductible" />
        <Stat label="Payé" value={formatDZD(sum((r) => Number(r.paid)))} />
        <Stat label="Reste à payer" value={formatDZD(sum((r) => Math.max(0, total(r) - Number(r.paid))))} />
      </div>
      {rows.length === 0 ? (
        <Card>
          <Empty>Aucun achat en {year}. Saisissez vos factures fournisseurs pour déduire leur TVA.</Empty>
        </Card>
      ) : (
        <Table head={["Date", "Désignation", "Fournisseur", "Compte", "HT", "TVA", "Règlement"]}>
          {rows.map((r) => (
            <tr key={r.p.id}>
              <td>{formatDate(r.p.date)}</td>
              <td>
                <Link href={`/admin/achats/${r.p.id}`} className="font-semibold hover:text-accent">
                  {r.p.label}
                </Link>
                {r.p.proof !== "invoice" && <span className="adm-muted block text-xs">{PROOF[r.p.proof]}</span>}
              </td>
              <td>{r.supplier ?? "—"}</td>
              <td title={ACCOUNTS[r.p.account]}>{r.p.account}</td>
              <td>{formatDZD(r.p.htCents)}</td>
              <td>{formatDZD(r.p.vatCents)}</td>
              <td>
                <Badge tone={Number(r.paid) >= total(r) ? "green" : Number(r.paid) ? "orange" : "gray"}>{Number(r.paid) >= total(r) ? "Payée" : Number(r.paid) ? "Partielle" : "À payer"}</Badge>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
