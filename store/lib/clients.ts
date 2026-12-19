import "server-only";
import { and, asc, desc, eq, ilike, or, type SQL } from "drizzle-orm";
import { z } from "zod";
import { db } from "./db";
import { CLIENT_TYPES, clients, documents, leads, orders, projects, warranties } from "./db/schema";
import type { Tx } from "./documents/store";
import type { Party } from "./documents/types";
import { displayPhone, normalizePhone } from "./text";
import { wilayas } from "./wilayas";

export type Client = typeof clients.$inferSelect;

export const clientInput = z.object({
  type: z.enum(CLIENT_TYPES).optional(),
  name: z.string().trim().max(160).default(""),
  company: z.string().trim().max(160).default(""),
  phone: z.string().trim().max(40).default(""),
  email: z.union([z.literal(""), z.email()]).default(""),
  address: z.string().trim().max(300).default(""),
  wilaya: z.coerce.number().int().min(1).max(69).optional(),
  commune: z.string().trim().max(120).default(""),
  legalForm: z.string().trim().max(60).default(""),
  activity: z.string().trim().max(200).default(""),
  rc: z.string().trim().max(60).default(""),
  nif: z.string().trim().max(60).default(""),
  nis: z.string().trim().max(60).default(""),
  ai: z.string().trim().max(60).default(""),
});

export type ClientInput = z.input<typeof clientInput>;

/** The values a form gives, as a client row: a company keeps the person as its contact. */
function toRow(input: z.output<typeof clientInput>) {
  const { company, name, phone, email, ...rest } = input;
  return {
    ...rest,
    type: input.type ?? (company ? ("company" as const) : ("individual" as const)),
    name: company || name,
    contactName: company ? name : "",
    phone: normalizePhone(phone) ?? phone,
    email: email.toLowerCase(),
  };
}

/**
 * The client behind a request or an order: matched on the phone number, else the e-mail; created
 * when new. Anyone can send a public form with someone else's number, so only the team may `complete`
 * the empty fields of an existing record. Nothing is ever overwritten.
 */
export async function findOrCreateClient(tx: Tx | typeof db, raw: ClientInput, { complete = false } = {}): Promise<Client | null> {
  const parsed = clientInput.safeParse(raw);
  if (!parsed.success) return null;
  const row = toRow(parsed.data);
  if (!row.name) return null;
  const keys: SQL[] = [];
  if (row.phone) keys.push(eq(clients.phone, row.phone));
  if (row.email) keys.push(eq(clients.email, row.email));
  const [found] = keys.length ? await tx.select().from(clients).where(or(...keys)).orderBy(asc(clients.createdAt)).limit(1) : [];
  if (!found) {
    const [created] = await tx.insert(clients).values(row).returning();
    return created;
  }
  if (!complete) return found;
  const gaps = Object.fromEntries(
    Object.entries(row).filter(([key, value]) => value && !found[key as keyof Client] && key !== "type"),
  );
  if (!Object.keys(gaps).length) return found;
  const [updated] = await tx.update(clients).set({ ...gaps, updatedAt: new Date() }).where(eq(clients.id, found.id)).returning();
  return updated;
}

/** The client already known by this phone number or e-mail, if any. */
export async function knownClientId(phone: string, email: string): Promise<string | null> {
  const keys: SQL[] = [];
  const normalized = normalizePhone(phone);
  if (normalized) keys.push(eq(clients.phone, normalized));
  if (email) keys.push(eq(clients.email, email.toLowerCase()));
  if (!keys.length) return null;
  const [found] = await db.select({ id: clients.id }).from(clients).where(or(...keys)).orderBy(asc(clients.createdAt)).limit(1);
  return found?.id ?? null;
}

export async function getClient(id: string): Promise<Client | null> {
  const [row] = await db.select().from(clients).where(eq(clients.id, id));
  return row ?? null;
}

const like = (q: string) => `%${q.replace(/[\\%_]/g, "\\$&")}%`;

export function searchClients(q: string, limit = 50) {
  const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 4);
  const where = words.length
    ? and(
        ...words.map((word) => {
          const phone = word.replace(/^0/, "").replace(/\D/g, "");
          return or(
            ilike(clients.name, like(word)),
            ilike(clients.contactName, like(word)),
            ilike(clients.email, like(word)),
            phone.length >= 4 ? ilike(clients.phone, like(phone)) : undefined,
          );
        }),
      )
    : undefined;
  return db.select().from(clients).where(where).orderBy(desc(clients.updatedAt)).limit(limit);
}

export async function clientHistory(id: string) {
  const [docs, clientOrders, clientLeads, covers, clientProjects] = await Promise.all([
    db.select().from(documents).where(eq(documents.clientId, id)).orderBy(desc(documents.createdAt)).limit(100),
    db.select().from(orders).where(eq(orders.clientId, id)).orderBy(desc(orders.createdAt)).limit(100),
    db.select().from(leads).where(eq(leads.clientId, id)).orderBy(desc(leads.createdAt)).limit(50),
    db.select().from(warranties).where(eq(warranties.clientId, id)).orderBy(desc(warranties.endsOn)).limit(100),
    db
      .selectDistinct({ id: projects.id, slug: projects.slug, name: projects.name, stage: projects.stage })
      .from(projects)
      .innerJoin(leads, eq(leads.projectId, projects.id))
      .where(eq(leads.clientId, id)),
  ]);
  return { documents: docs, orders: clientOrders, leads: clientLeads, warranties: covers, projects: clientProjects };
}

export const wilayaName = (code: number | null | undefined) => wilayas.find((w) => w.code === code)?.fr ?? "";

/** The client as printed on a document. */
type PartyFields = Pick<Client, "name"> & Partial<Pick<Client, "contactName" | "legalForm" | "activity" | "address" | "commune" | "wilaya" | "phone" | "email" | "rc" | "nif" | "nis" | "ai">>;

/** What a visitor typed, for the document they get back: never the stored record, which may be someone else's. */
export const typedParty = (raw: ClientInput): Party => buyerParty(toRow(clientInput.parse(raw)));

export function buyerParty(client: PartyFields): Party {
  const address = [client.address, client.commune, wilayaName(client.wilaya)].filter(Boolean).join(", ");
  return {
    name: client.name,
    contactName: client.contactName || undefined,
    legalForm: client.legalForm || undefined,
    activity: client.activity || undefined,
    address: address || undefined,
    phone: client.phone ? displayPhone(client.phone) : undefined,
    email: client.email || undefined,
    rc: client.rc || undefined,
    nif: client.nif || undefined,
    nis: client.nis || undefined,
    ai: client.ai || undefined,
  };
}
