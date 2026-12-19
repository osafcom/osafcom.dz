"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/lib/i18n/config";
import { send } from "@/lib/mail";
import { checkCaptcha, newCaptcha } from "@/lib/payments/captcha";
import { renderReceipt } from "@/lib/payments/receipt";
import { getPayment, startPayment } from "@/lib/payments/service";
import { allow, clientIp } from "@/lib/rate-limit";
import { formatDZD } from "@/lib/money";

export type PayState = { error?: "captcha" | "terms" | "rate" | "unavailable" | "closed" | "paid" | "amount" | "gateway"; message?: string; captcha?: { image: string; token: string } };

const localeOf = (form: FormData) => {
  const value = String(form.get("locale") ?? "fr");
  return isLocale(value) ? value : "fr";
};

export async function payAction(_: PayState, form: FormData): Promise<PayState> {
  const token = String(form.get("token") ?? "");
  const again = async (state: PayState): Promise<PayState> => ({ ...state, captcha: await newCaptcha(token) });
  if (!(await allow(`pay:${await clientIp()}`, 10, 600))) return again({ error: "rate" });
  if (form.get("terms") !== "on") return again({ error: "terms" });
  if (!(await checkCaptcha(token, String(form.get("captchaToken") ?? ""), String(form.get("captcha") ?? "")))) return again({ error: "captcha" });
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  const result = await startPayment(token, { lang: localeOf(form), email: email.success ? email.data : "" });
  if (result.ok) redirect(result.url);
  return again({ error: result.error, message: result.message });
}

export type ReceiptState = { sent?: boolean; failed?: boolean };

/** The receipt of a paid attempt, to the address the buyer gives (a few an hour at most). */
export async function emailReceiptAction(_: ReceiptState, form: FormData): Promise<ReceiptState> {
  const token = String(form.get("token") ?? "");
  const email = z.email().safeParse(String(form.get("email") ?? "").trim());
  if (!email.success || !(await allow(`receipt:${await clientIp()}`, 5, 3600)) || !(await allow(`mail:${email.data.toLowerCase()}`, 3, 3600))) return { failed: true };
  const found = await getPayment(token);
  const attempt = found?.attempts.find((a) => a.orderNumber === String(form.get("number")) && a.status === "paid");
  if (!found || !attempt) return { failed: true };
  const problem = await send({
    to: email.data,
    subject: `Reçu de paiement ${attempt.orderNumber} · ${found.reference}`,
    lines: ["Bonjour,", `Nous confirmons votre paiement de ${formatDZD(attempt.amountCents)} (autorisation ${attempt.approvalCode ?? "—"}).`, "Vous trouverez le reçu en pièce jointe."],
    attachments: [{ filename: `recu-${attempt.orderNumber}.pdf`, content: await renderReceipt(found, attempt) }],
  });
  return problem ? { failed: true } : { sent: true };
}
