import { and, eq } from "drizzle-orm";
import { Mail, Pencil, Send } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { DocumentLines } from "@/components/admin/document-lines";
import { ShareDocument } from "@/components/admin/share";
import { Badge, Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents } from "@/lib/db/schema";
import { getDocument, isExpired } from "@/lib/documents/store";
import { formatDate } from "@/lib/forms";
import { DOC_STATUS } from "@/lib/labels";
import { answerForClientAction, cancelQuoteAction, emailQuoteAction, sendQuoteAction } from "../actions";

export const metadata: Metadata = { title: "Devis" };

export default async function QuotePage({ params, searchParams }: PageProps<"/admin/devis/[id]">) {
  await requireUser();
  const quote = await getDocument((await params).id);
  if (!quote || quote.kind !== "quote") notFound();
  const state = isExpired(quote) ? "expired" : quote.status;
  const [request] = quote.parentId ? await db.select().from(documents).where(and(eq(documents.id, quote.parentId), eq(documents.kind, "request"))) : [];
  const hidden = <input type="hidden" name="id" value={quote.id} />;

  return (
    <>
      <PageHeader title={quote.number} subtitle={`${quote.data.buyer.name} · ${formatDate(quote.data.issuedAt)}${quote.data.validUntil ? ` · valable jusqu’au ${formatDate(quote.data.validUntil)}` : ""}`}>
        <Link href={`/admin/devis/nouveau?copie=${quote.id}`} className="adm-btn">
          Dupliquer
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />

      <div className="adm-card mb-5 flex flex-wrap items-center gap-3 p-4">
        <Badge tone={DOC_STATUS[state].tone}>{DOC_STATUS[state].label}</Badge>
        {quote.response && (
          <span className="text-sm">
            par {quote.response.name} le {formatDate(quote.respondedAt, true)}
            {quote.response.note && <span className="adm-muted"> · « {quote.response.note} »</span>}
          </span>
        )}
        {quote.orderId && (
          <Link href={`/admin/commandes/${quote.orderId}`} className="adm-btn adm-btn-primary ms-auto">
            Voir la commande
          </Link>
        )}
        {request && (
          <Link href={request.leadId ? `/admin/prospects/${request.leadId}` : "#"} className="text-sm font-semibold text-accent">
            Demande {request.number}
          </Link>
        )}
      </div>

      {quote.status === "draft" && (
        <Card title="Brouillon" className="mb-5">
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/devis/${quote.id}/modifier`} className="adm-btn">
              <Pencil className="size-4" />
              Modifier
            </Link>
            <a href={`/admin/documents/${quote.id}/pdf`} target="_blank" rel="noopener" className="adm-btn">
              Aperçu PDF
            </a>
            <form action={sendQuoteAction}>
              {hidden}
              <Submit confirm="Émettre ce devis ? Il sera daté, signé et ne pourra plus être modifié.">
                <Send className="size-4" />
                Émettre le devis
              </Submit>
            </form>
          </div>
        </Card>
      )}

      {quote.status !== "draft" && quote.status !== "cancelled" && (
        <Card title="Envoyer au client" className="mb-5">
          <p className="adm-muted mb-3 text-sm">Le client vérifie le devis avec le QR code et l’accepte en ligne ; la commande arrive alors ici.</p>
          <ShareDocument doc={quote} />
          {quote.data.buyer.email && (
            <form action={emailQuoteAction} className="mt-2">
              {hidden}
              <Submit className="adm-btn">
                <Mail className="size-4" />
                Envoyer à {quote.data.buyer.email}
              </Submit>
            </form>
          )}
        </Card>
      )}

      <DocumentLines data={quote.data} />

      {(quote.status === "sent" || quote.status === "draft") && (
        <div className="mt-5 flex flex-wrap gap-2">
          {quote.status === "sent" && (
            <>
              <form action={answerForClientAction}>
                {hidden}
                <input type="hidden" name="answer" value="accept" />
                <Submit className="adm-btn adm-btn-dark" confirm="Le client a accepté (par téléphone ou en personne) ? La commande sera créée.">
                  Accepté par le client
                </Submit>
              </form>
              <form action={answerForClientAction}>
                {hidden}
                <input type="hidden" name="answer" value="decline" />
                <Submit className="adm-btn" confirm="Marquer ce devis comme refusé ?">
                  Refusé par le client
                </Submit>
              </form>
            </>
          )}
          <form action={cancelQuoteAction}>
            {hidden}
            <Submit className="adm-btn adm-btn-danger" confirm="Annuler ce devis ?">
              Annuler le devis
            </Submit>
          </form>
        </div>
      )}
    </>
  );
}
