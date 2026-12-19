import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "./db";
import { settings } from "./db/schema";

export type Fee = { home: number | null; desk: number | null }; // centimes; null = confirmed by phone

export type StoreSettings = {
  storeName: string;
  phone: string;
  whatsapp: string;
  email: string;
  addressFr: string;
  addressAr: string;
  legalName: string;
  fax: string;
  bp: string;
  website: string;
  startupLabel: string;
  rc: string;
  nif: string;
  nis: string;
  ai: string;
  bankName: string;
  ccp: string;
  rib: string;
  accountHolder: string;
  defaultFee: Fee;
  wilayaFees: Record<string, Fee>;
  pickupEnabled: boolean;
  // Quotes, delivery notes and invoices
  legalForm: string;
  capital: string;
  activity: string;
  vatExempt: boolean; // IFU regime: documents carry no TVA
  stampOnCash: boolean; // add the droit de timbre to invoices paid in cash
  quoteValidityDays: number;
  paymentTerms: string;
  deliveryTerms: string;
  documentNote: string;
  sealImage: string; // company stamp and signature, printed on documents
};

export const DEFAULT_SETTINGS: StoreSettings = {
  storeName: "OSAFCOM Store",
  phone: "+213550894348",
  whatsapp: "+213550894348",
  email: "contact@osafcom.dz",
  addressFr: "Quartier Talaiche, Médéa 26000",
  addressAr: "المدية، الجزائر",
  legalName: "SPAS OSAFCOM",
  fax: "025544582",
  bp: "2000342922",
  website: "https://osafcom.dz",
  startupLabel: "1512221483",
  rc: "21B 0343899 00/26",
  nif: "002126034389948",
  nis: "002126010001768",
  ai: "26010021354",
  bankName: "",
  ccp: "",
  rib: "",
  accountHolder: "",
  defaultFee: { home: null, desk: null },
  wilayaFees: {},
  pickupEnabled: true,
  legalForm: "SPAS",
  capital: "100 000,00 DA",
  activity: "Développement de logiciels et vente de matériel informatique",
  vatExempt: false,
  stampOnCash: true,
  quoteValidityDays: 30,
  paymentTerms: "Paiement à la livraison ou par virement (CCP, BaridiMob, banque).",
  deliveryTerms: "Livraison sous 3 à 10 jours ouvrés après confirmation.",
  documentNote: "",
  sealImage: "",
};

export const getSettings = cache(async (): Promise<StoreSettings> => {
  const [row] = await db.select().from(settings).where(eq(settings.key, "store"));
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<StoreSettings>) ?? {}) };
});

export async function saveSettings(patch: Partial<StoreSettings>): Promise<void> {
  const value = { ...(await getSettings()), ...patch };
  await db
    .insert(settings)
    .values({ key: "store", value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date() } });
}

/** Delivery price for a wilaya and mode, in centimes. null means "we confirm it by phone". */
export function deliveryFee(store: StoreSettings, wilaya: number, mode: "home" | "desk" | "pickup"): number | null {
  if (mode === "pickup") return 0;
  return store.wilayaFees[String(wilaya)]?.[mode] ?? store.defaultFee[mode];
}
