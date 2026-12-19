import { desc, eq } from "drizzle-orm";
import { FileText, Truck } from "lucide-react";
import Link from "next/link";
import { confirmDelivery, creditInvoice, makeInvoice, makePurchaseOrder } from "@/app/admin/(panel)/commandes/documents";
import { Submit } from "@/components/admin/buttons";
import { ShareDocument } from "@/components/admin/share";
import { Badge, Card } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { PAYMENT_LABEL, deliveredQuantities, orderLines } from "@/lib/documents/flow";
import { DOCUMENT_TITLE } from "@/lib/documents/titles";
import { formatDate } from "@/lib/forms";
import { DOC_STATUS } from "@/lib/labels";

/** The order's paper trail: purchase order, delivery notes, invoice. */
export async function OrderDocuments({ orderId }: { orderId: string }) {
  const [docs, source] = await Promise.all([db.select().from(documents).where(eq(documents.orderId, orderId)).orderBy(desc(documents.createdAt)), orderLines(orderId)]);
  if (!source) return null;
  const closed = ["cancelled", "returned"].includes(source.order.status);
  const done = deliveredQuantities(source.docs, source.lines.length);
  const toDeliver = source.lines.some((l, i) => l.name !== "Frais de livraison" && done[i] < l.quantity);
  const hasPurchaseOrder = docs.some((d) => d.kind === "purchase_order" && d.status !== "cancelled");
  const hasInvoice = docs.some((d) => d.kind === "invoice" && d.status !== "cancelled");

  return (
    <Card title="Documents">
      <ul className="grid gap-3">
        {docs.map((doc) => (
          <li key={doc.id} className="rounded-xl border border-black/10 p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <span className="font-semibold">{DOCUMENT_TITLE[doc.kind]}</span>
              <span className="font-mono text-sm">{doc.number}</span>
              <Badge tone={DOC_STATUS[doc.status].tone}>{DOC_STATUS[doc.status].label}</Badge>
              <span className="adm-muted text-xs">{formatDate(doc.createdAt)}</span>
              {doc.kind === "quote" && (
                <Link href={`/admin/devis/${doc.id}`} className="ms-auto text-sm font-semibold text-accent">
                  Ouvrir
                </Link>
              )}
            </div>
            {doc.kind !== "quote" && <ShareDocument doc={doc} />}
            {doc.kind === "delivery_note" && doc.status === "prepared" && (
              <form action={confirmDelivery} className="mt-2">
                <input type="hidden" name="orderId" value={orderId} />
                <input type="hidden" name="id" value={doc.id} />
                <Submit className="adm-btn adm-btn-primary" confirm="Confirmer que la livraison a été remise au client ? Les garanties commencent aujourd’hui.">
                  Marquer comme livré
                </Submit>
              </form>
            )}
            {doc.kind === "invoice" && doc.status === "issued" && (
              <form action={creditInvoice} className="mt-2">
                <input type="hidden" name="orderId" value={orderId} />
                <input type="hidden" name="id" value={doc.id} />
                <Submit className="adm-btn adm-btn-danger" confirm="Annuler cette facture par un avoir ? Elle ne peut pas être supprimée.">
                  Annuler (avoir)
                </Submit>
              </form>
            )}
          </li>
        ))}
      </ul>
      {!closed && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {!hasPurchaseOrder && (
            <form action={makePurchaseOrder}>
              <input type="hidden" name="orderId" value={orderId} />
              <Submit className="adm-btn">
                <FileText className="size-4" />
                Bon de commande
              </Submit>
            </form>
          )}
          {toDeliver && (
            <Link href={`/admin/commandes/${orderId}/livraison`} className="adm-btn adm-btn-dark">
              <Truck className="size-4" />
              Préparer la livraison
            </Link>
          )}
          {!hasInvoice && (
            <form action={makeInvoice} className="flex flex-wrap items-center gap-2">
              <input type="hidden" name="orderId" value={orderId} />
              <select name="method" className="adm-input !w-auto" defaultValue={source.order.paymentMethod === "cod" ? "cash" : "transfer"} aria-label="Mode de paiement">
                {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <Submit className="adm-btn" confirm="Émettre la facture ? Elle est numérotée et ne pourra pas être modifiée.">
                Facturer
              </Submit>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
