import "server-only";
import { inArray } from "drizzle-orm";
import type { EditorState } from "@/components/admin/quote-editor";
import { getClient } from "../clients";
import { db } from "../db";
import { products } from "../db/schema";
import { isUuid } from "../forms";
import { htFromTtc, dinarsInput } from "../money";
import { getSettings } from "../settings";
import { getDocument, type Document } from "./store";
import type { Line } from "./types";

const asClient = async (id: string | null | undefined) => {
  const client = id ? await getClient(id) : null;
  return client ? { id: client.id, name: client.name, contactName: client.contactName, phone: client.phone } : null;
};

const editorLine = (line: Line, i: number) => ({
  key: `l${i}`,
  productId: line.productId,
  name: line.name,
  description: line.description ?? "",
  quantity: line.quantity,
  unit: line.unit,
  price: line.unitHtCents ? dinarsInput(line.unitHtCents) : "",
  taxRate: (line.taxRate === 0.09 ? 0.09 : line.taxRate === 0 ? 0 : 0.19) as 0 | 0.09 | 0.19,
  warrantyMonths: line.warrantyMonths ?? 0,
});

/** The quote editor's starting state: blank, from a request, from a client, or a copy of a quote. */
export async function editorState(source: { quote?: Document; request?: string; client?: string; copy?: string }): Promise<EditorState> {
  const store = await getSettings();
  const base: EditorState = {
    client: null,
    lines: [],
    discountPercent: 0,
    validityDays: store.quoteValidityDays,
    paymentTerms: store.paymentTerms,
    deliveryTerms: store.deliveryTerms,
    notes: "",
  };
  const quote = source.quote ?? (source.copy ? await getDocument(source.copy) : null);
  if (quote) {
    const { data } = quote;
    return {
      ...base,
      quoteId: source.quote?.id,
      client: await asClient(quote.clientId),
      lines: data.lines.map(editorLine),
      discountPercent: data.discountPercent,
      paymentTerms: data.paymentTerms ?? base.paymentTerms,
      deliveryTerms: data.deliveryTerms ?? base.deliveryTerms,
      notes: (data.notes ?? "").replace(store.documentNote, "").trim(),
    };
  }
  const request = source.request ? await getDocument(source.request) : null;
  if (request?.kind === "request") {
    const ids = request.data.lines.flatMap((l) => (l.productId ? [l.productId] : []));
    const catalog = ids.length ? await db.select().from(products).where(inArray(products.id, ids)) : [];
    // Prices come from the catalogue today; services without one are left to fill in.
    const lines = request.data.lines.map((line) => {
      const p = catalog.find((c) => c.id === line.productId);
      const rate = !p || store.vatExempt ? (store.vatExempt ? 0 : 0.19) : p.taxType === "TVA_9" ? 0.09 : p.taxType === "EXEMPT" ? 0 : 0.19;
      return { ...line, taxRate: rate, unitHtCents: p?.priceCents ? (store.vatExempt ? p.priceCents : htFromTtc(p.priceCents, p.taxType)) : 0, warrantyMonths: p?.warrantyMonths ?? 0 };
    });
    return { ...base, requestId: request.id, client: await asClient(request.clientId), lines: lines.map(editorLine) };
  }
  if (source.client && isUuid(source.client)) return { ...base, client: await asClient(source.client) };
  return base;
}
