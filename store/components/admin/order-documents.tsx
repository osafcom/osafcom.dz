import { desc, eq } from "drizzle-orm";
import { FileText, Truck } from "lucide-react";
import Link from "next/link";
import { confirmDelivery, creditInvoice, makeInvoice, makePurchaseOrder } from "@/app/admin/(panel)/commandes/documents";
import { Submit } from "@/components/admin/buttons";
import { ShareDocument } from "@/components/admin/share";
import { Badge, Card } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { buyerParty, getClient } from "@/lib/clients";
import { missingMentions } from "@/lib/documents/compliance";
import { PAYMENT_LABEL, deliveredQuantities, orderLines, sellerParty } from "@/lib/documents/flow";
import { DOCUMENT_TITLE } from "@/lib/documents/titles";
import { formatDate, today } from "@/lib/forms";
import { DOC_STATUS } from "@/lib/labels";
import { getSettings } from "@/lib/settings";

/** The order's paper trail: purchase order, delivery notes, invoice. */
export async function OrderDocuments({ orderId }: { orderId: string }) {
  const [docs, source] = await Promise.all([db.select().from(documents).where(eq(documents.orderId, orderId)).orderBy(desc(documents.createdAt)), orderLines(orderId)]);
  if (!source) return null;
  const closed = ["cancelled", "returned"].includes(source.order.status);
  const done = deliveredQuantities(source.docs, source.lines.length);
  const toDeliver = source.lines.some((l, i) => l.name !== "Frais de livraison" && done[i] < l.quantity);
  const hasPurchaseOrder = docs.some((d) => d.kind === "purchase_order" && d.status !== "cancelled");
  const hasInvoice = docs.some((d) => d.kind === "invoice" && d.status !== "cancelled");
  const client = source.order.clientId ? await getClient(source.order.clientId) : null;
  const missing =
    !closed && !hasInvoice
      ? missingMentions(sellerParty(await getSettings()), client ? buyerParty(client) : { name: source.order.customerName, address: source.order.address }, client ? client.type !== "individual" : !!source.order.company)
      : { seller: [], buyer: [] };
  const incomplete = missing.seller.length > 0 || missing.buyer.length > 0;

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
            {doc.kind !== "quote" && <ShareDocument doc={doc} back={`/admin/commandes/${orderId}`} />}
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
      {incomplete && (
        <div role="alert" className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Mentions légales manquantes sur la facture (décret 05-468)</p>
          {missing.seller.length > 0 && (
            <p>
              Vendeur : {missing.seller.join(", ")}. <Link href="/admin/reglages" className="font-semibold underline">Réglages</Link>
            </p>
          )}
          {missing.buyer.length > 0 && (
            <p>
              Client : {missing.buyer.join(", ")}.{" "}
              {client && (
                <Link href={`/admin/clients/${client.id}`} className="font-semibold underline">
                  Fiche client
                </Link>
              )}
            </p>
          )}
        </div>
      )}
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
              <label className="flex items-center gap-2 text-sm">
                <span className="adm-muted">Règlement le</span>
                <input type="date" name="due" defaultValue={today()} className="adm-input !w-auto" />
              </label>
              <Submit className="adm-btn" confirm={incomplete ? "Des mentions légales manquent (voir ci-dessus). Émettre quand même ? La facture ne pourra pas être modifiée." : "Émettre la facture ? Elle est numérotée et ne pourra pas être modifiée."}>
                Facturer
              </Submit>
            </form>
          )}
        </div>
      )}
    </Card>
  );
}
