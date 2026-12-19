"use server";

import { eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { searchForQuote } from "@/lib/catalog";
import { findOrCreateClient, searchClients } from "@/lib/clients";
import { db } from "@/lib/db";
import { documents, products } from "@/lib/db/schema";
import { issueQuote, respondToQuote, saveQuote } from "@/lib/documents/flow";
import { getDocument } from "@/lib/documents/store";
import { documentUrl } from "@/lib/documents/titles";
import { isUuid, str } from "@/lib/forms";
import { sendMail } from "@/lib/mail";

export async function findClientsAction(query: string) {
  await requireUser();
  const rows = await searchClients(String(query).slice(0, 80), 8);
  return rows.map((c) => ({ id: c.id, name: c.name, contactName: c.contactName, phone: c.phone }));
}

export async function findProductsAction(query: string) {
  await requireUser();
  const found = await searchForQuote(String(query).slice(0, 80));
  if (!found.length) return [];
  const rows = await db.select().from(products).where(inArray(products.id, found.map((f) => f.id)));
  return rows.map((p) => ({ id: p.id, name: p.name, unit: p.unit, priceCents: p.priceCents, taxType: p.taxType, warrantyMonths: p.warrantyMonths, stock: p.stock }));
}

export async function saveQuoteAction(form: FormData) {
  const user = await requireUser();
  const quoteId = str(form, "quoteId");
  const back = quoteId ? `/admin/devis/${quoteId}/modifier` : "/admin/devis/nouveau";
  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(String(form.get("payload")));
  } catch {
    redirect(`${back}?flash=invalid`);
  }
  if (!payload!.clientId && payload!.newClient) {
    const client = await findOrCreateClient(db, payload!.newClient as Record<string, string>, { complete: true });
    if (client) payload!.clientId = client.id;
  }
  const quote = await saveQuote(user.id, payload!, isUuid(quoteId) ? quoteId : undefined);
  if (!quote) redirect(`${back}?flash=invalid`);
  if (form.get("then") === "send") {
    await issueQuote(user.id, quote!.id);
    revalidatePath("/admin", "layout");
    redirect(`/admin/devis/${quote!.id}?flash=quotesent`);
  }
  redirect(`/admin/devis/${quote!.id}?flash=saved`);
}

function quoteId(form: FormData): string {
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/devis");
  return id;
}

export async function sendQuoteAction(form: FormData) {
  const user = await requireUser();
  const id = quoteId(form);
  const sent = await issueQuote(user.id, id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/devis/${id}?flash=${sent ? "quotesent" : "transition"}`);
}

export async function emailQuoteAction(form: FormData) {
  await requireUser();
  const doc = await getDocument(quoteId(form));
  if (!doc || doc.status === "draft" || !doc.data.buyer.email) redirect(`/admin/devis/${quoteId(form)}?flash=invalid`);
  const ok = await sendMail(doc!.data.buyer.email!, `Devis ${doc!.number} · ${doc!.data.seller.name}`, [
    "Bonjour,",
    "",
    `Veuillez trouver notre devis ${doc!.number} : ${documentUrl(doc!.token)}`,
    "Vous pouvez le télécharger, le vérifier et l’accepter en ligne depuis cette page.",
    "",
    doc!.data.seller.name,
    doc!.data.seller.phone ?? "",
  ]);
  redirect(`/admin/devis/${doc!.id}?flash=${ok ? "mailed" : "nomail"}`);
}

/** The team records an answer given by phone or in person. */
export async function answerForClientAction(form: FormData) {
  const user = await requireUser();
  const id = quoteId(form);
  const accept = form.get("answer") === "accept";
  const doc = await getDocument(id);
  const result = doc
    ? await respondToQuote(id, { accept, name: doc.data.buyer.contactName || doc.data.buyer.name, phone: doc.data.buyer.phone || "0000000000", note: "Saisi par l’équipe" }, user.id)
    : null;
  revalidatePath("/admin", "layout");
  if (result?.ok && result.accepted) redirect(`/admin/commandes/${result.orderId}?flash=created`);
  redirect(`/admin/devis/${id}?flash=${result?.ok ? "saved" : "transition"}`);
}

export async function cancelQuoteAction(form: FormData) {
  await requireUser();
  const id = quoteId(form);
  const doc = await getDocument(id);
  if (doc && doc.kind === "quote" && (doc.status === "draft" || doc.status === "sent")) {
    await db.update(documents).set({ status: "cancelled", updatedAt: new Date() }).where(eq(documents.id, id));
  }
  redirect(`/admin/devis/${id}?flash=saved`);
}
