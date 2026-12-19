import { desc, eq, inArray, or, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Empty, Flash, PageHeader, Stat, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents, transactions } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { formatDZD } from "@/lib/money";

export const metadata: Metadata = { title: "Factures" };

export default async function InvoicesPage({ searchParams }: PageProps<"/admin/factures">) {
  await requireUser();
  const rows = await db.select().from(documents).where(or(eq(documents.kind, "invoice"), eq(documents.kind, "credit_note"))).orderBy(desc(documents.createdAt)).limit(300);
  const orderIds = rows.flatMap((r) => (r.orderId ? [r.orderId] : []));
  const payments = orderIds.length
    ? await db
        .select({
          orderId: transactions.orderId,
          paid: sql<string>`coalesce(sum(case when ${transactions.status} <> 'confirmed' then 0 when ${transactions.direction} = 'in' then ${transactions.amountCents} else -${transactions.amountCents} end), 0)`,
        })
        .from(transactions)
        .where(inArray(transactions.orderId, orderIds))
        .groupBy(transactions.orderId)
    : [];
  const paidOf = (orderId: string | null) => Number(payments.find((p) => p.orderId === orderId)?.paid ?? 0);
  const issued = rows.filter((r) => r.kind === "invoice" && r.status === "issued");
  const month = today().slice(0, 7);
  const billed = issued.filter((r) => r.data.issuedAt.startsWith(month)).reduce((s, r) => s + r.totalCents, 0);
  const due = issued.reduce((s, r) => s + Math.max(0, r.totalCents - paidOf(r.orderId)), 0);

  return (
    <>
      <PageHeader title="Factures" subtitle="Numérotées sans trou ; une erreur se corrige par un avoir." />
      <Flash searchParams={searchParams} />
      <div className="mb-5 grid grid-cols-2 gap-3">
        <Stat label="Facturé ce mois" value={formatDZD(billed)} />
        <Stat label="Reste à encaisser" value={formatDZD(due)} />
      </div>
      {rows.length === 0 ? (
        <Card>
          <Empty>Aucune facture. Depuis une commande, choisissez « Facturer ».</Empty>
        </Card>
      ) : (
        <Table head={["Numéro", "Client", "Date", "Montant", "Paiement", "Commande"]}>
          {rows.map((r) => {
            const paid = paidOf(r.orderId);
            const state = r.kind === "credit_note" ? { tone: "gray" as const, label: "Avoir" } : r.status === "cancelled" ? { tone: "gray" as const, label: "Annulée" } : paid >= r.totalCents ? { tone: "green" as const, label: "Payée" } : paid > 0 ? { tone: "orange" as const, label: `Reste ${formatDZD(r.totalCents - paid)}` } : { tone: "red" as const, label: "À encaisser" };
            return (
              <tr key={r.id}>
                <td>
                  <a href={`/admin/documents/${r.id}/pdf`} target="_blank" rel="noopener" className="font-mono font-semibold hover:text-accent">
                    {r.number}
                  </a>
                </td>
                <td>{r.data.buyer.name}</td>
                <td className="whitespace-nowrap">{formatDate(r.data.issuedAt)}</td>
                <td className="whitespace-nowrap font-semibold">
                  {r.kind === "credit_note" ? "−" : ""}
                  {formatDZD(r.totalCents)}
                </td>
                <td>
                  <Badge tone={state.tone}>{state.label}</Badge>
                </td>
                <td>{r.orderId && <Link href={`/admin/commandes/${r.orderId}`} className="font-semibold text-accent">Ouvrir</Link>}</td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
