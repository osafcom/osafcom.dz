// How a company's identity is written on documents and pages.
import type { Seller } from "./types";

const LEGAL_FORMS: Record<string, string> = {
  SPAS: "Société par actions simplifiée (SPAS)",
  SPA: "Société par actions (SPA)",
  SARL: "Société à responsabilité limitée (SARL)",
  EURL: "Entreprise unipersonnelle à responsabilité limitée (EURL)",
};

/** "Société par actions simplifiée (SPAS) au capital de 100 000,00 DA" */
export const legalLine = (p: { legalForm?: string; capital?: string }) =>
  [p.legalForm ? (LEGAL_FORMS[p.legalForm.trim().toUpperCase()] ?? p.legalForm) : "", p.capital && `au capital de ${p.capital}`].filter(Boolean).join(" ");

const formName = (legalForm = "") => LEGAL_FORMS[legalForm.trim().toUpperCase()] ?? legalForm;

/**
 * The company's full letterhead, row by row, as it prints on documents and receipts. Documents
 * signed before a field existed simply do not have it.
 */
export function letterhead(s: Seller): [label: string, value: string][][] {
  const rows: [string, string | undefined][][] = [
    [["Adresse", s.address], ["BP", s.bp]],
    [["RC", s.rc], ["AI", s.ai], ["NIF", s.nif], ["NIS", s.nis]],
    [["Forme juridique", formName(s.legalForm).replace(/ \([A-Z]+\)$/, "")], ["Capital social", s.capital], ["Label Startup", s.startupLabel]],
    [["Activité", s.activity]],
    [["RIB", [s.bankName, s.rib, s.accountHolder && `(${s.accountHolder})`].filter(Boolean).join(" ")], ["CCP", s.ccp]],
    [["E-mail", s.email], ["Téléphone", s.phone], ["Fax", s.fax], ["Site web", s.website]],
  ];
  return rows.map((row) => row.filter((pair): pair is [string, string] => !!pair[1])).filter((row) => row.length);
}

/** A letterhead row as one line: "RC : … · AI : …" */
export const letterheadLine = (row: [string, string][]) => row.map(([label, value]) => `${label} : ${value}`).join("   ·   ");
