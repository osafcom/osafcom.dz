// The mentions décret exécutif 05-468 (article 3) asks for on an invoice, plus the NIF that the
// tax administration expects. Shown before issuing, since an invoice cannot be edited afterwards.
import type { Party } from "./types";

const SELLER: [keyof Party, string][] = [["legalForm", "forme juridique"], ["activity", "activité"], ["address", "adresse"], ["rc", "RC"], ["nif", "NIF"], ["nis", "NIS"]];
const PROFESSIONAL: [keyof Party, string][] = [["legalForm", "forme juridique"], ["activity", "activité"], ["address", "adresse"], ["rc", "RC"], ["nif", "NIF"], ["nis", "NIS"]];
const CONSUMER: [keyof Party, string][] = [["address", "adresse"]];

const absent = (party: Party, fields: [keyof Party, string][]) => fields.filter(([key]) => !party[key]).map(([, label]) => label);

export function missingMentions(seller: Party, buyer: Party, professional: boolean): { seller: string[]; buyer: string[] } {
  return { seller: absent(seller, SELLER), buyer: absent(buyer, professional ? PROFESSIONAL : CONSUMER) };
}
