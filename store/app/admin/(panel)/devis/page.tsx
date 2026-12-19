import { and, desc, eq, sql } from "drizzle-orm";
import { FilePlus2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { isExpired } from "@/lib/documents/store";
import { formatDate, today } from "@/lib/forms";
import { DOC_STATUS } from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { QuoteStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Devis" };

const FILTERS = ["", "draft", "sent", "accepted", "declined"] as const;

export default async function QuotesPage({ searchParams }: PageProps<"/admin/devis">) {
  await requireUser();
  const status = String((await searchParams).statut ?? "");
  const filter = FILTERS.find((f) => f === status) ?? "";
  const [requests, quotes, [sum]] = await Promise.all([
    db.select().from(documents).where(and(eq(documents.kind, "request"), eq(documents.status, "received"))).orderBy(desc(documents.createdAt)).limit(50),
    db.select().from(documents).where(and(eq(documents.kind, "quote"), filter ? eq(documents.status, filter) : undefined)).orderBy(desc(documents.createdAt)).limit(150),
    db
      .select({ n: sql<number>`count(*)::int`, value: sql<string>`coalesce(sum(${documents.totalCents}), 0)` })
      .from(documents)
      .where(and(eq(documents.kind, "quote"), eq(documents.status, "sent"), sql`(${documents.validUntil} is null or ${documents.validUntil} >= ${today()})`)),
  ]);

  return (
    <>
      <PageHeader title="Devis" subtitle={`${sum.n} en attente de réponse · ${formatDZD(Number(sum.value))}`}>
        <Link href="/admin/devis/nouveau" className="adm-btn adm-btn-primary">
          <FilePlus2 className="size-4" />
          Nouveau devis
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <QuoteStats />

      {requests.length > 0 && (
        <Card title={`Demandes à chiffrer (${requests.length})`} className="mb-5">
          <ul className="divide-y divide-black/5 text-sm">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-2.5">
                <span className="font-mono font-semibold">{r.number}</span>
                <span className="min-w-0 flex-1">
                  {r.data.buyer.name}
                  <span className="adm-muted"> · {r.data.lines.length ? `${r.data.lines.length} ligne(s)` : (r.data.message ?? "").slice(0, 60)}</span>
                </span>
                <span className="adm-muted">{formatDate(r.createdAt, true)}</span>
                <Link href={r.leadId ? `/admin/prospects/${r.leadId}` : "#"} className="adm-btn">
                  Détail
                </Link>
                <Link href={`/admin/devis/nouveau?demande=${r.id}`} className="adm-btn adm-btn-primary">
                  Chiffrer
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link key={f} href={f ? `/admin/devis?statut=${f}` : "/admin/devis"} className={`adm-btn ${filter === f ? "adm-btn-dark" : ""}`}>
            {f ? DOC_STATUS[f].label : "Tous"}
          </Link>
        ))}
      </div>

      {quotes.length === 0 ? (
        <Card>
          <Empty>Aucun devis. Chiffrez une demande ou créez-en un.</Empty>
        </Card>
      ) : (
        <Table head={["Numéro", "Client", "Date", "Montant TTC", "État"]}>
          {quotes.map((q) => {
            const state = isExpired(q) ? "expired" : q.status;
            return (
              <tr key={q.id}>
                <td>
                  <Link href={`/admin/devis/${q.id}`} className="font-mono font-semibold hover:text-accent">
                    {q.number}
                  </Link>
                </td>
                <td>{q.data.buyer.name}</td>
                <td className="whitespace-nowrap">{formatDate(q.data.issuedAt)}</td>
                <td className="whitespace-nowrap font-semibold">{formatDZD(q.totalCents)}</td>
                <td>
                  <Badge tone={DOC_STATUS[state].tone}>{DOC_STATUS[state].label}</Badge>
                </td>
              </tr>
            );
          })}
        </Table>
      )}
    </>
  );
}
