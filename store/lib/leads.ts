import "server-only";
import { z } from "zod";
import { knownClientId } from "./clients";
import { db } from "./db";
import { LEAD_TYPES, leads } from "./db/schema";
import { notifyTeam } from "./mail";
import { normalizePhone, reference } from "./text";

export type Lead = typeof leads.$inferSelect;

export const leadInput = z
  .object({
    type: z.enum(LEAD_TYPES).default("contact"),
    name: z.string().trim().min(2).max(120),
    company: z.string().trim().max(160).default(""),
    email: z.union([z.literal(""), z.email()]).default(""),
    phone: z.string().trim().max(40).default(""),
    needs: z.array(z.string().trim().max(80)).max(12).default([]),
    message: z.string().trim().max(4000).default(""),
    items: z
      .array(
        z.object({
          productId: z.uuid().optional(),
          name: z.string().trim().min(1).max(200),
          quantity: z.number().int().min(1).max(999),
        }),
      )
      .max(50)
      .default([]),
    locale: z.string().max(5).default("fr"),
    source: z.string().max(40).default("website"),
  })
  .refine((v) => v.email || v.phone, { message: "A phone number or an email is required", path: ["email"] });

export type LeadInput = z.input<typeof leadInput>;

export async function createLead(raw: unknown): Promise<Lead | null> {
  const parsed = leadInput.safeParse(raw);
  if (!parsed.success) return null;
  const input = parsed.data;
  const [lead] = await db
    .insert(leads)
    .values({
      ...input,
      phone: normalizePhone(input.phone) ?? input.phone,
      clientId: await knownClientId(input.phone, input.email),
      reference: reference(input.type === "quote" ? "DEV" : "L"),
    })
    .returning();
  return lead;
}

export function notifyNewLead(lead: Lead): Promise<void> {
  return notifyTeam(
    `${lead.type === "quote" ? "Demande de devis" : "Nouveau message"} ${lead.reference} : ${lead.name}`,
    [
      `Nom : ${lead.name}`,
      lead.company && `Entreprise : ${lead.company}`,
      lead.phone && `Téléphone : ${lead.phone}`,
      lead.email && `E-mail : ${lead.email}`,
      lead.needs.length ? `Besoins : ${lead.needs.join(", ")}` : "",
      lead.items.length ? `Articles : ${lead.items.map((i) => `${i.quantity} × ${i.name}`).join(", ")}` : "",
      "",
      lead.message,
    ].filter((l): l is string => typeof l === "string"),
    lead.email,
  );
}
