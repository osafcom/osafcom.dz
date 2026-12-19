import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { DOC_STATUS } from "@/lib/labels";
import { confirmDelivery } from "../commandes/documents";
import { CareStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Livraisons" };

export default async function DeliveriesPage({ searchParams }: PageProps<"/admin/livraisons">) {
  await requireUser();
  const notes = await db.select().from(documents).where(eq(documents.kind, "delivery_note")).orderBy(desc(documents.createdAt)).limit(200);
  const waiting = notes.filter((n) => n.status === "prepared").length;
  return (
    <>
      <PageHeader title="Livraisons" subtitle={`${waiting} bon(s) à remettre`} />
      <Flash searchParams={searchParams} />
      <CareStats view="deliveries" />
      {notes.length === 0 ? (
        <Card>
          <Empty>Aucun bon de livraison. Ouvrez une commande et choisissez « Préparer la livraison ».</Empty>
        </Card>
      ) : (
        <Table head={["Numéro", "Client", "Adresse", "Date", "État", ""]}>
          {notes.map((n) => (
            <tr key={n.id}>
              <td>
                <a href={`/admin/documents/${n.id}/pdf`} target="_blank" rel="noopener" className="font-mono font-semibold hover:text-accent">
                  {n.number}
                </a>
              </td>
              <td>{n.orderId ? <Link href={`/admin/commandes/${n.orderId}`}>{n.data.buyer.name}</Link> : n.data.buyer.name}</td>
              <td className="adm-muted">{n.data.delivery?.address}</td>
              <td className="whitespace-nowrap">{formatDate(n.createdAt)}</td>
              <td>
                <Badge tone={DOC_STATUS[n.status].tone}>{DOC_STATUS[n.status].label}</Badge>
              </td>
              <td>
                {n.status === "prepared" && n.orderId && (
                  <form action={confirmDelivery}>
                    <input type="hidden" name="orderId" value={n.orderId} />
                    <input type="hidden" name="id" value={n.id} />
                    <Submit className="adm-btn adm-btn-primary" confirm="Confirmer que la livraison a été remise au client ? Les garanties commencent aujourd’hui.">
                      Livré
                    </Submit>
                  </form>
                )}
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
