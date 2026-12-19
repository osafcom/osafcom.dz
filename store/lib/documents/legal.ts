// How a company's legal form and capital are written on documents and pages.

const LEGAL_FORMS: Record<string, string> = {
  SPAS: "Société par actions simplifiée (SPAS)",
  SPA: "Société par actions (SPA)",
  SARL: "Société à responsabilité limitée (SARL)",
  EURL: "Entreprise unipersonnelle à responsabilité limitée (EURL)",
};

/** "Société par actions simplifiée (SPAS) au capital de 100 000,00 DA" */
export const legalLine = (p: { legalForm?: string; capital?: string }) =>
  [p.legalForm ? (LEGAL_FORMS[p.legalForm.trim().toUpperCase()] ?? p.legalForm) : "", p.capital && `au capital de ${p.capital}`].filter(Boolean).join(" ");
