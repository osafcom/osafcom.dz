// What a commercial document contains: a snapshot taken when it is made, so that later changes to a
// product or a client never alter a document already sent.

export type Party = {
  name: string;
  contactName?: string;
  legalForm?: string;
  capital?: string;
  activity?: string;
  address?: string;
  phone?: string;
  fax?: string;
  email?: string;
  website?: string;
  bp?: string;
  startupLabel?: string;
  rc?: string;
  nif?: string;
  nis?: string;
  ai?: string;
};

export type Seller = Party & { bankName?: string; rib?: string; ccp?: string; accountHolder?: string };

export type Line = {
  productId?: string;
  name: string;
  description?: string;
  quantity: number;
  unit: string;
  unitHtCents: number;
  taxRate: number; // 0, 0.09 or 0.19
  warrantyMonths?: number;
  serials?: string[];
  orderLine?: number; // on a delivery note: which line of the order this is
};

export type TaxLine = { rate: number; baseCents: number; taxCents: number };

export type Totals = {
  grossCents: number; // before the discount, before tax
  discountCents: number;
  htCents: number;
  taxes: TaxLine[];
  taxCents: number;
  ttcCents: number;
  stampCents: number; // droit de timbre, cash payments only
  netCents: number; // what the client pays
};

export type DocumentData = {
  issuedAt: string; // ISO date and time
  seller: Seller;
  buyer: Party;
  lines: Line[];
  totals: Totals;
  discountPercent: number;
  vatExempt: boolean; // IFU regime: no TVA is charged
  paymentMethod?: string;
  paymentDate?: string; // YYYY-MM-DD: when the invoice is, or was, to be settled
  paymentTerms?: string;
  deliveryTerms?: string;
  notes?: string;
  validUntil?: string; // YYYY-MM-DD
  message?: string; // the client's request, in their words
  delivery?: { address: string; driverName: string; driverId: string; vehicle: string };
  references?: { label: string; number: string }[];
};
