import { Download, ExternalLink, MessageCircle } from "lucide-react";
import type { Document } from "@/lib/documents/store";
import { DOCUMENT_TITLE, documentUrl } from "@/lib/documents/titles";
import { normalizePhone } from "@/lib/text";
import { CopyButton } from "./copy-button";

/** Everything needed to hand a document to the client: WhatsApp, link, PDF. */
export function ShareDocument({ doc }: { doc: Document }) {
  const url = documentUrl(doc.token);
  const phone = normalizePhone(doc.data.buyer.phone ?? "")?.slice(1);
  const message = `Bonjour, voici notre ${DOCUMENT_TITLE[doc.kind].toLowerCase()} ${doc.number} : ${url}`;
  return (
    <div className="flex flex-wrap gap-2">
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
    </div>
  );
}
