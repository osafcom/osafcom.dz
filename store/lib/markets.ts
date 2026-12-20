// Public procurement (loi n° 23-12 du 5 août 2023; decree 15-247 still applies where no new text
// replaces it). Pure helpers for the stages, the files to prepare and the dates that matter.
import { MARKET_PROCEDURES, MARKET_STAGES, type ChecklistItem } from "./db/schema";

export type Stage = (typeof MARKET_STAGES)[number];

export const STAGE: Record<Stage, string> = {
  detected: "Annonce repérée",
  study: "Étude de l’annonce",
  specs: "Cahier des charges retiré",
  decision: "Décision de participer",
  candidacy: "Dossier de candidature",
  technical: "Offre technique",
  financial: "Offre financière",
  submission: "Plis déposés",
  opening: "Ouverture des plis",
  evaluation: "Évaluation",
  provisional: "Attribution provisoire",
  appeals: "Recours, justifications de prix",
  final: "Attribution définitive",
  contract: "Marché signé",
  service_order: "Ordre de service",
  execution: "Exécution",
  invoicing: "Situations et facturation",
  reception: "Réceptions",
  collection: "Encaissement",
  closed: "Terminé",
  lost: "Perdu",
  abandoned: "Abandonné",
};

export const PROCEDURE: Record<(typeof MARKET_PROCEDURES)[number], string> = {
  open_tender: "Appel d’offres ouvert",
  restricted_tender: "Appel d’offres restreint",
  consultation: "Consultation (sous les seuils)",
  negotiated: "Procédure négociée",
  purchase_order: "Bon de commande (sans consultation)",
};

export const OPEN_STAGES: Stage[] = ["detected", "study", "specs", "decision", "candidacy", "technical", "financial"];
export const WAITING_STAGES: Stage[] = ["submission", "opening", "evaluation", "provisional", "appeals", "final"];
export const RUNNING_STAGES: Stage[] = ["contract", "service_order", "execution", "invoicing", "reception", "collection"];
export const WON_STAGES: Stage[] = [...RUNNING_STAGES, "closed", "final"];

const items = (group: string, labels: string[]): ChecklistItem[] => labels.map((label) => ({ group, label, done: false }));

/** The usual pieces; the cahier des charges of each call has the last word. */
export function defaultChecklist(): ChecklistItem[] {
  return [
    ...items("Dossier de candidature", [
      "Déclaration de candidature (modèle du cahier des charges), signée",
      "Déclaration de probité, signée",
      "Statuts de la société",
      "Justificatif des pouvoirs du signataire",
      "Extrait du registre de commerce",
      "NIF, NIS et article d’imposition",
      "Extrait de rôle apuré ou avec échéancier",
      "Mise à jour CNAS et CASNOS",
      "Casier judiciaire du gérant",
      "Bilans ou références bancaires (capacités financières)",
      "Références professionnelles et attestations de bonne exécution",
      "Moyens humains et matériels (CV, diplômes, liste du matériel)",
      "Certificats ou agréments exigés",
      "Attestation du label start-up (avantages le cas échéant)",
    ]),
    ...items("Offre technique", [
      "Déclaration à souscrire, signée",
      "Mémoire technique justificatif",
      "Planning et délai d’exécution",
      "Fiches techniques des produits proposés",
      "Caution de soumission (si exigée)",
      "Cahier des charges paraphé, dernière page avec « lu et accepté »",
    ]),
    ...items("Offre financière", [
      "Lettre de soumission, signée et cachetée",
      "Bordereau des prix unitaires (BPU), prix en chiffres et en lettres",
      "Détail quantitatif et estimatif (DQE)",
      "Décomposition du prix global et forfaitaire (si demandée)",
      "Sous-détail des prix (si demandé)",
    ]),
    ...items("Dépôt", ["Trois enveloppes séparées, cachetées et identifiées", "Enveloppe extérieure anonyme « à n’ouvrir que par la commission »", "Dépôt avant la date et l’heure limites, reçu conservé"]),
    ...items("Après l’attribution", [
      "Suivi de l’avis d’attribution provisoire (BOMOP, presse, portail)",
      "Justification des prix si demandée",
      "Attribution définitive",
      "Caution de bonne exécution (si exigée)",
      "Signature du marché ou du contrat",
      "Ordre de service de démarrage reçu",
      "Situations de travaux ou de services",
      "Facture définitive en quatre exemplaires conforme au bordereau des prix",
      "Procès-verbal de réception provisoire",
      "Procès-verbal de réception définitive",
      "Mainlevée des cautions et solde encaissé",
    ]),
  ];
}

export const CRITERIA = [
  ["fit", "Correspond à notre métier"],
  ["capacity", "Nous avons les moyens et les références demandés"],
  ["time", "Délais réalisables"],
  ["margin", "Marge suffisante"],
  ["cash", "Trésorerie et cautions supportables"],
  ["chance", "Chances face à la concurrence"],
] as const;

export function score(values: Record<string, number>): number | null {
  const given = CRITERIA.map(([k]) => values[k]).filter((v) => v > 0);
  return given.length ? Math.round((given.reduce((a, b) => a + b, 0) / (given.length * 5)) * 100) : null;
}

const shift = (day: string, days: number) => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

type Dated = {
  stage: Stage; withdrawBy: string | null; submitBy: string | null; openingOn: string | null; preparationDays: number; provisionalOn: string | null; appealDays: number;
  serviceOrderOn: string | null; executionDays: number | null; provisionalReceptionOn: string | null; warrantyMonths: number;
};

/** Dates that follow from the ones entered. */
export function derived(m: Dated) {
  const appealEnds = m.provisionalOn ? shift(m.provisionalOn, m.appealDays) : null;
  // Art. 76 of loi 23-12: offers bind 90 days plus the preparation time, from the opening.
  const validUntil = m.openingOn ? shift(m.openingOn, 90 + m.preparationDays) : null;
  const dueDelivery = m.serviceOrderOn && m.executionDays ? shift(m.serviceOrderOn, m.executionDays) : null;
  const warrantyEnds = m.provisionalReceptionOn ? shift(m.provisionalReceptionOn, Math.round(m.warrantyMonths * 30.44)) : null;
  return { appealEnds, validUntil, dueDelivery, warrantyEnds };
}

export type Deadline = { date: string; label: string };

/** What is coming for a market, from today. */
export function deadlines(m: Dated, today: string): Deadline[] {
  const d = derived(m);
  const open = OPEN_STAGES.includes(m.stage);
  const list: [string | null, string, boolean][] = [
    [m.withdrawBy, "Retrait du cahier des charges", open && ["detected", "study"].includes(m.stage)],
    [m.submitBy, "Dépôt des offres", open],
    [m.openingOn, "Ouverture des plis", [...OPEN_STAGES, "submission"].includes(m.stage)],
    [d.appealEnds, "Fin du délai de recours", ["provisional", "appeals", "evaluation"].includes(m.stage)],
    [d.validUntil, "Fin de validité de l’offre", WAITING_STAGES.includes(m.stage)],
    [d.dueDelivery, "Échéance d’exécution", ["service_order", "execution"].includes(m.stage)],
    [d.warrantyEnds, "Fin du délai de garantie", ["reception", "collection", "closed"].includes(m.stage)],
  ];
  return list.filter(([date, , relevant]) => date && relevant && date >= today).map(([date, label]) => ({ date: date!, label }));
}

export const priceTotals = (lines: { quantity: number; costCents: number; priceCents: number }[], rate = 0.19) => {
  const ht = lines.reduce((s, l) => s + l.quantity * l.priceCents, 0);
  const cost = lines.reduce((s, l) => s + l.quantity * l.costCents, 0);
  const vat = Math.round(ht * rate);
  return { ht, vat, ttc: ht + vat, cost, margin: ht - cost, marginPct: ht ? Math.round(((ht - cost) * 100) / ht) : null };
};

/** The twenty steps in five phases, for the lists and the stepper. */
export const PHASES: { key: "preparation" | "attribution" | "execution" | "clos"; label: string; stages: Stage[] }[] = [
  { key: "preparation", label: "Préparation", stages: ["detected", "study", "specs", "decision", "candidacy", "technical", "financial"] },
  { key: "attribution", label: "Dépôt et attribution", stages: ["submission", "opening", "evaluation", "provisional", "appeals", "final"] },
  { key: "execution", label: "Exécution et encaissement", stages: ["contract", "service_order", "execution", "invoicing", "reception", "collection"] },
  { key: "clos", label: "Clos", stages: ["closed", "lost", "abandoned"] },
];
export const phaseOf = (stage: Stage) => PHASES.find((p) => p.stages.includes(stage))!;

/** The stages in their order, without the two ways out. */
export const PATH: Stage[] = MARKET_STAGES.filter((s) => s !== "lost" && s !== "abandoned");
export const nextStage = (stage: Stage): Stage | null => (PATH.includes(stage) ? (PATH[PATH.indexOf(stage) + 1] ?? null) : null);

/** Where the file should be, judging by its sales documents and dates; only ever forward. */
export function suggestedStage(
  m: { stage: Stage; finalOn: string | null; provisionalOn: string | null; contractOn: string | null; serviceOrderOn: string | null },
  sales: { orders: number; invoicedCents: number; collectedCents: number },
): Stage | null {
  if (!PATH.includes(m.stage)) return null;
  const reached: Stage | null =
    sales.invoicedCents > 0 ? (sales.collectedCents >= sales.invoicedCents ? "collection" : "invoicing")
    : sales.orders > 0 ? "execution"
    : m.serviceOrderOn ? "service_order"
    : m.contractOn ? "contract"
    : m.finalOn ? "final"
    : m.provisionalOn ? "provisional"
    : null;
  return reached && PATH.indexOf(reached) > PATH.indexOf(m.stage) ? reached : null;
}
