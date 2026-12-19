"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { respondToQuote } from "@/lib/documents/flow";
import { getDocumentByToken } from "@/lib/documents/store";
import { notifyTeam } from "@/lib/mail";
import { pushTeam } from "@/lib/push";
import { allow, clientIp } from "@/lib/rate-limit";
import { normalizePhone } from "@/lib/text";

export type AnswerState = { error?: "invalid" | "rate" | "closed" | "expired" };

export async function answerQuoteAction(_: AnswerState, form: FormData): Promise<AnswerState> {
  const token = String(form.get("token") ?? "");
  const ip = await clientIp();
  if (!(await allow(`answer:${ip}`, 10, 600))) return { error: "rate" };
  const quote = await getDocumentByToken(token);
  const phone = normalizePhone(String(form.get("phone") ?? ""));
  if (!quote || !phone) return { error: "invalid" };
  const accept = form.get("answer") === "accept";
  const result = await respondToQuote(quote.id, {
    accept,
    name: String(form.get("name") ?? ""),
    phone,
    note: String(form.get("note") ?? ""),
    ip,
  });
  if (!result.ok) return { error: result.reason };
  after(async () => {
    const title = accept ? `Devis accepté : ${quote.number}` : `Devis refusé : ${quote.number}`;
    const body = `${quote.data.buyer.name} · ${String(form.get("name"))}`;
    await Promise.all([pushTeam(title, body, `/admin/devis/${quote.id}`), notifyTeam(title, [body, String(form.get("note") ?? "")])]);
  });
  revalidatePath(`/[lang]/d/[token]`, "page");
  return {};
}
