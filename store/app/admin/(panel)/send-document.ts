"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { emailDocument } from "@/lib/documents/email";
import { getDocument } from "@/lib/documents/store";
import { isUuid, str } from "@/lib/forms";

export async function emailDocumentAction(form: FormData) {
  await requireUser();
  const back = str(form, "back", 200);
  const target = /^\/admin\/[\w/-]*$/.test(back) ? back : "/admin";
  const id = str(form, "id");
  const doc = isUuid(id) ? await getDocument(id) : null;
  const problem = doc ? await emailDocument(doc, str(form, "to", 200)) : "Document introuvable.";
  redirect(`${target}?${new URLSearchParams(problem ? { flash: "nomail", why: problem.slice(0, 200) } : { flash: "mailed" })}`);
}
