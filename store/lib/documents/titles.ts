import { storeUrl } from "../site";
import type { Document } from "./store";

export const DOCUMENT_TITLE: Record<Document["kind"], string> = {
  request: "Demande de devis",
  quote: "Devis",
  purchase_order: "Bon de commande",
  delivery_note: "Bon de livraison",
  invoice: "Facture",
  credit_note: "Facture d’avoir",
};

/** The public page of a document, printed on it as a QR code. */
export const documentUrl = (token: string) => `${storeUrl()}/fr/d/${token}`;
