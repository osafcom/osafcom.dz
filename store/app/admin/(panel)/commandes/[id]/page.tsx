import { asc, desc, eq } from "drizzle-orm";
import { MessageCircle, Phone, Printer } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { MarketLink } from "@/components/admin/market-link";
import { OrderDocuments } from "@/components/admin/order-documents";
import { OrderPayments } from "@/components/admin/order-payments";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { TX_METHODS, orderEvents, transactions, users } from "@/lib/db/schema";
import { erpConfig } from "@/lib/erp";
import { formatDate, today } from "@/lib/forms";
import { DELIVERY_MODE, ORDER_ACTION, ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATE, TX_METHOD } from "@/lib/labels";
import { formatDZD, dinarsInput } from "@/lib/money";
import { NEXT_STATUSES, paymentState } from "@/lib/order-status";
import { getOrder } from "@/lib/orders";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { changeStatus, recordPayment, saveNotes, sendToErp, updateDelivery } from "../actions";
import { OneOrderStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Commande" };

export default async function OrderPage({ params, searchParams }: PageProps<"/admin/commandes/[id]">) {
  await requireUser();
  const { id } = await params;
  const found = await getOrder(id);
  if (!found) notFound();
  const { order, items } = found;

  const [payments, events] = await Promise.all([
    db.select().from(transactions).where(eq(transactions.orderId, id)).orderBy(asc(transactions.createdAt)),
    db
      .select({ event: orderEvents, by: users.name })
      .from(orderEvents)
      .leftJoin(users, eq(users.id, orderEvents.userId))
      .where(eq(orderEvents.orderId, id))
      .orderBy(desc(orderEvents.createdAt)),
  ]);
  const paid = payments.filter((p) => p.status === "confirmed").reduce((sum, p) => sum + (p.direction === "in" ? p.amountCents : -p.amountCents), 0);
  const state = paymentState(order.totalCents, paid);
  const wilaya = wilayas.find((w) => w.code === order.wilaya)?.fr;
  const phone = order.phone.replace(/\D/g, "");

  return (
    <>
      <PageHeader title={order.reference} subtitle={`${formatDate(order.createdAt, true)} · ${order.source === "web" ? "Boutique en ligne" : order.source === "quote" ? "Devis accepté" : "Saisie par l’équipe"}`}>
        <Link href={`/admin/commandes/${order.id}/proforma`} className="adm-btn">
          <Printer className="size-4" />
          Facture proforma
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OneOrderStats orderId={order.id} />

      <div className="adm-card mb-5 flex flex-wrap items-center gap-3 p-4">
        <Badge tone={ORDER_STATUS[order.status].tone}>{ORDER_STATUS[order.status].label}</Badge>
        <Badge tone={PAYMENT_STATE[state].tone}>Paiement : {PAYMENT_STATE[state].label.toLowerCase()}</Badge>
        <span className="flex-1" />
        {NEXT_STATUSES[order.status].map((next, position) => (
          <form key={next} action={changeStatus}>
            <input type="hidden" name="id" value={order.id} />
            <input type="hidden" name="status" value={next} />
            <Submit
              className={`adm-btn ${next === "cancelled" || next === "returned" ? "adm-btn-danger" : position === 0 ? "adm-btn-primary" : ""}`}
              confirm={
                next === "cancelled" || next === "returned"
                  ? "Annuler ou retourner cette commande remet les articles en stock. Continuer ?"
                  : next === "delivered"
                    ? "Confirmer la remise au client ? Le bon de livraison est créé ou clos, et les garanties commencent aujourd’hui."
                    : undefined
              }
            >
              {ORDER_ACTION[next]}
            </Submit>
          </form>
        ))}
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
        <div className="grid gap-5">
          <Table head={["Article", "Prix unitaire", "Qté", "Total"]}>
            {items.map((i) => (
              <tr key={i.id}>
                <td>
                  <div className="font-medium">{i.name}</div>
                  {i.sku && <div className="adm-muted text-xs">{i.sku}</div>}
                </td>
                <td className="whitespace-nowrap">{formatDZD(i.unitCents)}</td>
                <td>{i.quantity}</td>
                <td className="whitespace-nowrap font-semibold">{formatDZD(i.totalCents)}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={3} className="adm-muted">
                Livraison
              </td>
              <td className="whitespace-nowrap">{order.deliveryCents === null ? "à confirmer" : formatDZD(order.deliveryCents)}</td>
            </tr>
            <tr>
              <td colSpan={3} className="font-bold">
                Total TTC
              </td>
              <td className="whitespace-nowrap text-lg font-extrabold">{formatDZD(order.totalCents)}</td>
            </tr>
          </Table>

          <OrderDocuments orderId={order.id} />
          <OrderPayments orderId={order.id} phone={order.phone} email={order.email} />

          <Card title="Paiements">
            {payments.length === 0 ? (
              <Empty>Aucun paiement enregistré.</Empty>
            ) : (
              <ul className="mb-4 divide-y divide-black/5 text-sm">
                {payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <span>
                      {formatDate(p.occurredOn)} · {TX_METHOD[p.method]}
                      {p.reference && ` · ${p.reference}`}
                    </span>
                    <strong className={p.direction === "out" ? "text-rose-700" : "text-emerald-700"}>
                      {p.direction === "out" ? "−" : "+"}
                      {formatDZD(p.amountCents)}
                    </strong>
                  </li>
                ))}
              </ul>
            )}
            <p className="mb-3 text-sm">
              Reste à encaisser : <strong>{formatDZD(Math.max(0, order.totalCents - paid))}</strong>
            </p>
            <form action={recordPayment} className="grid gap-3 sm:grid-cols-3">
              <input type="hidden" name="id" value={order.id} />
              <label className="adm-field">
                Montant (DA)
                <input name="amount" required inputMode="decimal" defaultValue={order.totalCents > paid ? dinarsInput(order.totalCents - paid) : ""} className="adm-input" />
              </label>
              <label className="adm-field">
                Moyen
                <select name="method" className="adm-input" defaultValue={order.paymentMethod === "transfer" ? "ccp" : "cash"}>
                  {TX_METHODS.map((m) => (
                    <option key={m} value={m}>
                      {TX_METHOD[m]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                Date
                <input name="date" type="date" defaultValue={today()} className="adm-input" />
              </label>
              <label className="adm-field">
                Référence
                <input name="reference" className="adm-input" placeholder="N° de virement, reçu…" />
              </label>
              <label className="adm-field">
                Nature
                <select name="kind" className="adm-input">
                  <option value="payment">Encaissement</option>
                  <option value="refund">Remboursement</option>
                </select>
              </label>
              <Submit className="adm-btn adm-btn-dark self-end">Enregistrer</Submit>
            </form>
          </Card>
        </div>

        <div className="grid gap-5">
          <Card title="Client">
            <p className="font-semibold">{order.customerName}</p>
            {order.company && (
              <p className="text-sm">
                {order.company} {order.taxId && <span className="adm-muted">· {order.taxId}</span>}
              </p>
            )}
            <p className="mt-1 text-sm">{displayPhone(order.phone)}</p>
            {order.email && <p className="text-sm">{order.email}</p>}
            <div className="mt-3 flex gap-2">
              <a href={`tel:${order.phone}`} className="adm-btn">
                <Phone className="size-4" />
                Appeler
              </a>
              <a href={`https://wa.me/${phone}`} target="_blank" rel="noopener" className="adm-btn">
                <MessageCircle className="size-4" />
                WhatsApp
              </a>
            </div>
          </Card>

          <MarketLink orderId={order.id} marketId={order.marketId} clientId={order.clientId} />

          <Card title="Livraison">
            <p className="text-sm font-semibold">{DELIVERY_MODE[order.deliveryMode]}</p>
            <p className="text-sm">
              {[order.address, order.commune, wilaya].filter(Boolean).join(", ")}
            </p>
            <p className="adm-muted mt-1 text-sm">Paiement prévu : {PAYMENT_METHOD[order.paymentMethod]}</p>
            {order.notes && <p className="mt-2 rounded-lg bg-amber-50 p-2.5 text-sm">« {order.notes} »</p>}
            <form action={updateDelivery} className="mt-3 flex items-end gap-2">
              <input type="hidden" name="id" value={order.id} />
              <label className="adm-field flex-1">
                Frais de livraison (DA)
                <input name="delivery" inputMode="decimal" defaultValue={dinarsInput(order.deliveryCents)} className="adm-input" />
              </label>
              <Submit className="adm-btn">Mettre à jour</Submit>
            </form>
          </Card>

          {(erpConfig() || order.erpState !== "off") && (
            <Card title="SYS Capital (ERP)">
              {order.erpState === "synced" ? (
                <>
                  <p className="text-sm">
                    <Badge tone="green">Envoyée</Badge> {order.erpOrderNumber}
                  </p>
                  {order.erpError && (
                    <form action={sendToErp} className="mt-2">
                      <input type="hidden" name="id" value={order.id} />
                      <Submit className="adm-btn">Resynchroniser le statut</Submit>
                    </form>
                  )}
                </>
              ) : (
                <>
                  <p className="adm-muted text-sm">
                    {order.erpState === "failed" ? "L’envoi a échoué." : "La commande part vers l’ERP dès que vous la confirmez."}
                  </p>
                  <form action={sendToErp} className="mt-2">
                    <input type="hidden" name="id" value={order.id} />
                    <Submit className="adm-btn">{order.erpState === "failed" ? "Réessayer" : "Envoyer maintenant"}</Submit>
                  </form>
                </>
              )}
              {order.erpError && <p className="mt-2 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-900">{order.erpError}</p>}
            </Card>
          )}

          <Card title="Notes internes">
            <form action={saveNotes} className="grid gap-2">
              <input type="hidden" name="id" value={order.id} />
              <textarea name="internalNotes" rows={3} defaultValue={order.internalNotes} className="adm-input" />
              <Submit className="adm-btn justify-self-start">Enregistrer</Submit>
            </form>
          </Card>

          <Card title="Historique">
            <ul className="grid gap-2 text-sm">
              {events.map(({ event, by }) => (
                <li key={event.id}>
                  <span className="adm-muted">
                    {formatDate(event.createdAt, true)}
                    {by && ` · ${by}`}
                  </span>
                  <br />
                  {event.message.replace(/: (\w+) → (\w+)/, (_, a: keyof typeof ORDER_STATUS, b: keyof typeof ORDER_STATUS) => `: ${ORDER_STATUS[a]?.label ?? a} → ${ORDER_STATUS[b]?.label ?? b}`)}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
