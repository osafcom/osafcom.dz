import { and, desc, eq } from "drizzle-orm";
import { CreditCard, Mail, MessageCircle, RefreshCw } from "lucide-react";
import { cancelPaymentLink, checkPayment, createPaymentLink, emailPaymentLink } from "@/app/admin/(panel)/commandes/payments";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { documents, paymentAttempts, paymentRequests } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { formatDZD, dinarsInput } from "@/lib/money";
import { MIN_CENTS, amountDue, payableInvoice, paymentsEnabled } from "@/lib/payments/service";
import { storeUrl } from "@/lib/site";
import { normalizePhone } from "@/lib/text";
import { CopyButton } from "./copy-button";

const REQUEST = { open: { label: "En attente", tone: "blue" }, paid: { label: "Payé", tone: "green" }, cancelled: { label: "Annulé", tone: "gray" } } as const;
const ATTEMPT = { pending: "Non confirmé", paid: "Payé", failed: "Refusé", cancelled: "Rejeté" } as const;

/** CIB / Edahabia payment links for an order, and what SATIM answered. */
export async function OrderPayments({ orderId, phone, email }: { orderId: string; phone: string; email: string }) {
  if (!paymentsEnabled()) {
    return (
      <Card title="Paiement en ligne (CIB / Edahabia)">
        <p className="adm-muted text-sm">Le paiement SATIM n’est pas configuré sur ce serveur.</p>
      </Card>
    );
  }
  const [invoice] = await db.select().from(documents).where(and(eq(documents.orderId, orderId), eq(documents.kind, "invoice"), eq(documents.status, "issued")));
  const due = await amountDue(orderId, invoice && payableInvoice(invoice) ? invoice.id : null);
  const requests = await db.select().from(paymentRequests).where(eq(paymentRequests.orderId, orderId)).orderBy(desc(paymentRequests.createdAt));
  const attempts = requests.length
    ? await db.select({ a: paymentAttempts, token: paymentRequests.token }).from(paymentAttempts).innerJoin(paymentRequests, eq(paymentRequests.id, paymentAttempts.requestId)).where(eq(paymentRequests.orderId, orderId)).orderBy(desc(paymentAttempts.createdAt))
    : [];
  const wa = normalizePhone(phone)?.slice(1) ?? "";

  return (
    <Card title="Paiement en ligne (CIB / Edahabia)">
      {due >= MIN_CENTS ? (
        <form action={createPaymentLink} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="orderId" value={orderId} />
          <label className="adm-field">
            Montant à demander (DA)
            <input name="amount" inputMode="decimal" defaultValue={dinarsInput(due)} className="adm-input !w-40" />
          </label>
          <Submit className="adm-btn adm-btn-primary">
            <CreditCard className="size-4" />
            Créer le lien
          </Submit>
          <p className="adm-muted w-full text-xs">Reste dû : {formatDZD(due)}. Un montant plus petit sert d’acompte.</p>
        </form>
      ) : (
        <p className="adm-muted text-sm">Rien à encaisser.</p>
      )}
      <ul className="mt-3 grid gap-3">
        {requests.map((r) => {
          const url = `${storeUrl()}/fr/payer/${r.token}`;
          const state = REQUEST[r.status];
          return (
            <li key={r.id} className="rounded-xl border border-black/10 p-3">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <strong>{formatDZD(r.amountCents)}</strong>
                <Badge tone={state.tone}>{state.label}</Badge>
                <span className="adm-muted text-xs">{formatDate(r.createdAt, true)}</span>
              </div>
              {r.status === "open" && (
                <div className="grid gap-2">
                  <div className="flex flex-wrap gap-2">
                    <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Bonjour, voici le lien pour payer ${formatDZD(r.amountCents)} par carte CIB ou Edahabia : ${url}`)}`} target="_blank" rel="noopener" className="adm-btn adm-btn-dark">
                      <MessageCircle className="size-4" />
                      WhatsApp
                    </a>
                    <CopyButton text={url} label="Copier le lien" />
                    <form action={cancelPaymentLink}>
                      <input type="hidden" name="orderId" value={orderId} />
                      <input type="hidden" name="id" value={r.id} />
                      <Submit className="adm-btn adm-btn-danger" confirm="Désactiver ce lien de paiement ?">
                        Désactiver
                      </Submit>
                    </form>
                  </div>
                  <form action={emailPaymentLink} className="flex flex-wrap gap-2">
                    <input type="hidden" name="orderId" value={orderId} />
                    <input type="hidden" name="token" value={r.token} />
                    <input name="to" type="email" required defaultValue={email} placeholder="E-mail du client" aria-label="E-mail du client" className="adm-input !w-auto min-w-0 flex-1" />
                    <Submit className="adm-btn">
                      <Mail className="size-4" />
                      Envoyer
                    </Submit>
                  </form>
                </div>
              )}
              {attempts
                .filter((x) => x.a.requestId === r.id)
                .map(({ a }) => (
                  <div key={a.id} className="mt-2 flex flex-wrap items-center gap-2 border-t border-black/5 pt-2 text-xs">
                    <span className="adm-muted">{formatDate(a.createdAt, true)}</span>
                    <span className="font-semibold">{ATTEMPT[a.status]}</span>
                    <span className="adm-muted">{[a.approvalCode && `autorisation ${a.approvalCode}`, a.message].filter(Boolean).join(" · ")}</span>
                    {a.status === "pending" && a.gatewayOrderId && (
                      <form action={checkPayment} className="ms-auto">
                        <input type="hidden" name="orderId" value={orderId} />
                        <input type="hidden" name="token" value={r.token} />
                        <input type="hidden" name="number" value={a.orderNumber} />
                        <Submit className="adm-btn">
                          <RefreshCw className="size-3.5" />
                          Vérifier
                        </Submit>
                      </form>
                    )}
                  </div>
                ))}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
