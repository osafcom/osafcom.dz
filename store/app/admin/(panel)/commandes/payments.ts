"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { documents, paymentRequests } from "@/lib/db/schema";
import { amount, isUuid, str } from "@/lib/forms";
import { send } from "@/lib/mail";
import { formatDZD } from "@/lib/money";
import { MIN_CENTS, amountDue, getPayment, openRequest, payableInvoice, settlePayment } from "@/lib/payments/service";
import { announcePayment } from "@/lib/payments/notify";
import { storeUrl } from "@/lib/site";

const back = (orderId: string, params: Record<string, string>): never => redirect(`/admin/commandes/${orderId}?${new URLSearchParams(params)}`);

function orderOf(form: FormData) {
  const orderId = str(form, "orderId");
  if (!isUuid(orderId)) redirect("/admin/commandes");
  return orderId;
}

/** A link for all or part of what is due (a deposit, for instance). */
export async function createPaymentLink(form: FormData) {
  const user = await requireUser();
  const orderId = orderOf(form);
  const [invoice] = await db.select().from(documents).where(and(eq(documents.orderId, orderId), eq(documents.kind, "invoice"), eq(documents.status, "issued")));
  const documentId = invoice && payableInvoice(invoice) ? invoice.id : null;
  const cents = amount(form, "amount");
  if (!cents || cents < MIN_CENTS || cents > (await amountDue(orderId, documentId))) back(orderId, { flash: "payamount" });
  await openRequest({ orderId, documentId, amountCents: cents!, createdBy: user.id });
  back(orderId, { flash: "paylink" });
}

export async function cancelPaymentLink(form: FormData) {
  await requireUser();
  const orderId = orderOf(form);
  const id = str(form, "id");
  if (isUuid(id)) await db.update(paymentRequests).set({ status: "cancelled", updatedAt: new Date() }).where(and(eq(paymentRequests.id, id), eq(paymentRequests.status, "open")));
  back(orderId, { flash: "saved" });
}

export async function emailPaymentLink(form: FormData) {
  await requireUser();
  const orderId = orderOf(form);
  const to = z.email().safeParse(str(form, "to", 200));
  const found = await getPayment(str(form, "token", 60));
  if (!to.success || !found || found.order.id !== orderId) back(orderId, { flash: "invalid" });
  const url = `${storeUrl()}/fr/payer/${found!.request.token}`;
  const problem = await send({
    to: to.data!,
    subject: `Paiement en ligne · ${found!.reference} · SPAS OSAFCOM`,
    lines: ["Bonjour,", `Vous pouvez régler ${formatDZD(Math.min(found!.request.amountCents, found!.due))} (${found!.reference}) par carte CIB ou Edahabia sur la page sécurisée de la SATIM.`],
    button: { label: "Payer en ligne", url },
  });
  back(orderId, problem ? { flash: "nomail", why: problem.slice(0, 200) } : { flash: "mailed" });
}

/** Asks SATIM again about a payment the buyer did not come back from. */
export async function checkPayment(form: FormData) {
  await requireUser();
  const orderId = orderOf(form);
  const token = str(form, "token", 60);
  const result = await settlePayment(token, str(form, "number", 20));
  if (result?.paidNow) await announcePayment((await getPayment(token))!, result.attempt);
  back(orderId, { flash: result?.attempt.status === "paid" ? "payment" : "paypending" });
}
