import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db } from "../db";
import { documentCounters, documents, type DOCUMENT_KINDS, type DOCUMENT_STATUSES } from "../db/schema";
import { isUuid, today } from "../forms";
import { signDocument } from "./sign";
import type { DocumentData } from "./types";

export type Document = typeof documents.$inferSelect;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];
export type DocumentStatus = (typeof DOCUMENT_STATUSES)[number];
export type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const PREFIX: Record<DocumentKind, string> = {
  request: "DEM",
  quote: "DEV",
  purchase_order: "BC",
  delivery_note: "BL",
  invoice: "FAC",
  credit_note: "AV",
};

/** The next number of a kind for this year, taken inside the caller's transaction so none is ever skipped. */
async function nextNumber(tx: Tx, kind: DocumentKind) {
  const year = Number(today().slice(0, 4));
  const [{ value }] = await tx
    .insert(documentCounters)
    .values({ kind, year, value: 1 })
    .onConflictDoUpdate({ target: [documentCounters.kind, documentCounters.year], set: { value: sql`${documentCounters.value} + 1` } })
    .returning({ value: documentCounters.value });
  return { year, seq: value, number: `${PREFIX[kind]}-${year}-${String(value).padStart(4, "0")}` };
}

export async function createDocument(
  tx: Tx,
  input: {
    kind: DocumentKind;
    status: DocumentStatus;
    data: DocumentData;
    clientId?: string | null;
    leadId?: string | null;
    orderId?: string | null;
    parentId?: string | null;
    marketId?: string | null;
    createdBy?: string | null;
  },
): Promise<Document> {
  const numbering = await nextNumber(tx, input.kind);
  const signature = await signDocument({ kind: input.kind, number: numbering.number, data: input.data });
  const [row] = await tx
    .insert(documents)
    .values({
      ...input,
      ...numbering,
      token: randomBytes(24).toString("base64url"),
      totalCents: input.data.totals.netCents,
      validUntil: input.data.validUntil ?? null,
      signature,
    })
    .returning();
  return row;
}

/** Replaces a draft's content (a quote not yet sent) and signs it again. */
export async function rewriteDocument(tx: Tx, doc: Document, data: DocumentData, patch: Partial<Document> = {}): Promise<Document> {
  const signature = await signDocument({ kind: doc.kind, number: doc.number, data });
  const [row] = await tx
    .update(documents)
    .set({ ...patch, data, totalCents: data.totals.netCents, validUntil: data.validUntil ?? null, signature, updatedAt: new Date() })
    .where(eq(documents.id, doc.id))
    .returning();
  return row;
}

export async function getDocument(id: string): Promise<Document | null> {
  if (!isUuid(id)) return null;
  const [row] = await db.select().from(documents).where(eq(documents.id, id));
  return row ?? null;
}

export async function getDocumentByToken(token: string): Promise<Document | null> {
  if (!/^[\w-]{20,64}$/.test(token)) return null;
  const [row] = await db.select().from(documents).where(eq(documents.token, token));
  return row ?? null;
}

export async function documentOf(orderId: string, kind: DocumentKind): Promise<Document | null> {
  const rows = await db.select().from(documents).where(and(eq(documents.orderId, orderId), eq(documents.kind, kind)));
  return rows.find((d) => d.status !== "cancelled") ?? null;
}

/** A sent quote past its validity date can no longer be accepted. */
export const isExpired = (doc: Pick<Document, "kind" | "status" | "validUntil">) =>
  doc.kind === "quote" && doc.status === "sent" && !!doc.validUntil && doc.validUntil < today();
