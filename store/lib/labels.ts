// French labels and badge colours used in the back office.
import type {
  CONDITIONS,
  CONTENT_CHANNELS,
  CONTENT_STATUSES,
  DELIVERY_MODES,
  LEAD_STATUSES,
  LEAD_TYPES,
  PAYMENT_METHODS,
  PROJECT_HEALTH,
  PROJECT_KINDS,
  PROJECT_STAGES,
  TASK_AREAS,
  TASK_STATUSES,
  TX_CATEGORIES,
  TX_METHODS,
} from "./db/schema";
import type { OrderStatus, PaymentState } from "./order-status";

type Labels<T extends readonly string[]> = Record<T[number], string>;
export type Tone = "gray" | "blue" | "purple" | "orange" | "green" | "red";
type Tagged<K extends string> = Record<K, { label: string; tone: Tone }>;

export const ORDER_STATUS: Tagged<OrderStatus> = {
  new: { label: "Nouvelle", tone: "orange" },
  confirmed: { label: "Confirmée", tone: "blue" },
  preparing: { label: "En préparation", tone: "purple" },
  shipped: { label: "Expédiée", tone: "blue" },
  delivered: { label: "Livrée", tone: "green" },
  cancelled: { label: "Annulée", tone: "gray" },
  returned: { label: "Retournée", tone: "red" },
};

export const ORDER_ACTION: Record<OrderStatus, string> = {
  new: "Rouvrir",
  confirmed: "Confirmer",
  preparing: "Mettre en préparation",
  shipped: "Marquer expédiée",
  delivered: "Marquer livrée",
  cancelled: "Annuler la commande",
  returned: "Marquer retournée",
};

export const PAYMENT_STATE: Tagged<PaymentState> = {
  unpaid: { label: "Non payée", tone: "gray" },
  partial: { label: "Partielle", tone: "orange" },
  paid: { label: "Payée", tone: "green" },
};

export const DELIVERY_MODE: Labels<typeof DELIVERY_MODES> = { home: "À domicile", desk: "Point relais", pickup: "Retrait à Médéa" };
export const PAYMENT_METHOD: Labels<typeof PAYMENT_METHODS> = { cod: "À la livraison", transfer: "Virement" };
export const CONDITION: Labels<typeof CONDITIONS> = { new: "Neuf", refurbished: "Reconditionné", used: "Occasion" };

export const TX_CATEGORY: Labels<typeof TX_CATEGORIES> = {
  sale: "Vente",
  refund: "Remboursement",
  service: "Prestation",
  purchase: "Achat marchandise",
  delivery: "Livraison",
  marketing: "Marketing",
  salary: "Salaires",
  hosting: "Hébergement",
  other: "Autre",
  tax: "Impôts et taxes",
};

export const TX_METHOD: Labels<typeof TX_METHODS> = {
  cash: "Espèces",
  ccp: "CCP",
  baridimob: "BaridiMob",
  bank: "Virement bancaire",
  cheque: "Chèque",
  cib: "Carte CIB",
  edahabia: "Edahabia",
  other: "Autre",
};

export const LEAD_STATUS: Tagged<(typeof LEAD_STATUSES)[number]> = {
  new: { label: "Nouveau", tone: "orange" },
  contacted: { label: "Contacté", tone: "blue" },
  qualified: { label: "Qualifié", tone: "purple" },
  proposal: { label: "Offre envoyée", tone: "blue" },
  won: { label: "Gagné", tone: "green" },
  lost: { label: "Perdu", tone: "gray" },
};

export const LEAD_TYPE: Labels<typeof LEAD_TYPES> = { contact: "Message", quote: "Devis", manual: "Ajouté" };

export const PROJECT_KIND: Labels<typeof PROJECT_KINDS> = { product: "Produit", client: "Projet client", internal: "Interne" };

export const PROJECT_STAGE: Labels<typeof PROJECT_STAGES> = {
  idea: "Idée",
  building: "En construction",
  launching: "Lancement",
  selling: "En vente",
  maintenance: "Maintenance",
  paused: "En pause",
};

export const HEALTH: Tagged<(typeof PROJECT_HEALTH)[number]> = {
  on_track: { label: "En bonne voie", tone: "green" },
  at_risk: { label: "À risque", tone: "orange" },
  blocked: { label: "Bloqué", tone: "red" },
};

export const TASK_AREA: Labels<typeof TASK_AREAS> = {
  development: "Développement",
  marketing: "Marketing",
  sales: "Commercial",
  launch: "Lancement",
  support: "Support",
  admin: "Administratif",
};

export const TASK_STATUS: Labels<typeof TASK_STATUSES> = { todo: "À faire", doing: "En cours", done: "Fait" };

export const CHANNEL: Labels<typeof CONTENT_CHANNELS> = {
  facebook: "Facebook",
  instagram: "Instagram",
  linkedin: "LinkedIn",
  tiktok: "TikTok",
  youtube: "YouTube",
  email: "E-mail",
  event: "Événement",
  ads: "Publicité",
  seo: "Référencement",
  other: "Autre",
};

export const CONTENT_STATUS: Tagged<(typeof CONTENT_STATUSES)[number]> = {
  idea: { label: "Idée", tone: "gray" },
  draft: { label: "Brouillon", tone: "purple" },
  scheduled: { label: "Programmé", tone: "blue" },
  published: { label: "Publié", tone: "green" },
};

export const DOC_STATUS: Record<string, { label: string; tone: Tone }> = {
  received: { label: "À traiter", tone: "orange" },
  quoted: { label: "Devis fait", tone: "blue" },
  draft: { label: "Brouillon", tone: "gray" },
  sent: { label: "Envoyé", tone: "blue" },
  accepted: { label: "Accepté", tone: "green" },
  declined: { label: "Refusé", tone: "red" },
  expired: { label: "Expiré", tone: "gray" },
  issued: { label: "Émis", tone: "blue" },
  prepared: { label: "À livrer", tone: "orange" },
  delivered: { label: "Livré", tone: "green" },
  cancelled: { label: "Annulé", tone: "gray" },
};

export const CLAIM_STATUS: Record<string, { label: string; tone: Tone }> = {
  open: { label: "Ouverte", tone: "orange" },
  diagnosing: { label: "Diagnostic", tone: "blue" },
  repairing: { label: "En réparation", tone: "purple" },
  replaced: { label: "Remplacé", tone: "green" },
  rejected: { label: "Refusée", tone: "red" },
  closed: { label: "Clôturée", tone: "gray" },
};

export const PROOF: Record<"invoice" | "deed" | "delivery_note" | "receipt" | "none", string> = {
  invoice: "Facture (avec RC, NIF et TVA)",
  deed: "Acte de vente ou contrat (particulier)",
  delivery_note: "Bon de livraison seulement : réclamez la facture",
  receipt: "Reçu de paiement seulement",
  none: "Aucun justificatif",
};
