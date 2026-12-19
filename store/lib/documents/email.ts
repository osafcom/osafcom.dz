import "server-only";
import { z } from "zod";
import { send } from "../mail";
import { renderPdf } from "./pdf";
import type { Document } from "./store";
import { DOCUMENT_TITLE, documentUrl } from "./titles";

/** A document to the client, with the signed PDF attached. Returns why it failed, or null. */
export async function emailDocument(doc: Document, to: string): Promise<string | null> {
  if (doc.status === "draft" || !z.email().safeParse(to).success) return "Adresse e-mail non valide.";
  const title = DOCUMENT_TITLE[doc.kind];
  return send({
    to,
    subject: `${title} ${doc.number} · ${doc.data.seller.name}`,
    lines: [
      "Bonjour,",
      `Veuillez trouver ci-joint : ${title.toLowerCase()} ${doc.number}.`,
      doc.kind === "quote" ? "Vous pouvez le vérifier et l’accepter en ligne depuis le bouton ci-dessous." : "Le document peut être vérifié en ligne depuis le bouton ci-dessous.",
      [doc.data.seller.name, doc.data.seller.phone].filter(Boolean).join(" · "),
    ],
    button: { label: doc.kind === "quote" ? "Voir et accepter le devis" : "Voir le document", url: documentUrl(doc.token) },
    attachments: [{ filename: `${doc.number}.pdf`, content: await renderPdf(doc) }],
  });
}
