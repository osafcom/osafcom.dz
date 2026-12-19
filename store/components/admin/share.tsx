import { Download, ExternalLink, Mail, MessageCircle } from "lucide-react";
import { emailDocumentAction } from "@/app/admin/(panel)/send-document";
import type { Document } from "@/lib/documents/store";
import { DOCUMENT_TITLE, documentUrl } from "@/lib/documents/titles";
import { normalizePhone } from "@/lib/text";
import { Submit } from "./buttons";
import { CopyButton } from "./copy-button";

/** Everything needed to hand a document to the client: e-mail, WhatsApp, link, PDF. */
export function ShareDocument({ doc, back }: { doc: Document; back: string }) {
  const url = documentUrl(doc.token);
  const phone = normalizePhone(doc.data.buyer.phone ?? "")?.slice(1);
  const message = `Bonjour, voici notre ${DOCUMENT_TITLE[doc.kind].toLowerCase()} ${doc.number} : ${url}`;
  return (
    <div className="flex flex-wrap items-start gap-2">
      <a href={`https://wa.me/${phone ?? ""}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener" className="adm-btn adm-btn-dark">
        <MessageCircle className="size-4" />
        WhatsApp
      </a>
      <CopyButton text={url} label="Copier le lien" />
      <a href={url} target="_blank" rel="noopener" className="adm-btn">
        <ExternalLink className="size-4" />
        Voir
      </a>
      <a href={`/admin/documents/${doc.id}/pdf`} target="_blank" rel="noopener" className="adm-btn">
        <Download className="size-4" />
        PDF
      </a>
      <details className="group open:w-full">
        <summary className="adm-btn cursor-pointer list-none [&::-webkit-details-marker]:hidden">
          <Mail className="size-4" />
          E-mail
        </summary>
        <form action={emailDocumentAction} className="mt-2 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={doc.id} />
          <input type="hidden" name="back" value={back} />
          <input name="to" type="email" required defaultValue={doc.data.buyer.email ?? ""} placeholder="E-mail du client" aria-label="E-mail du client" className="adm-input !w-auto min-w-0 flex-1" />
          <Submit className="adm-btn adm-btn-primary">Envoyer avec le PDF</Submit>
        </form>
      </details>
    </div>
  );
}
