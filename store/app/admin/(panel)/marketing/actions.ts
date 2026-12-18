"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CONTENT_CHANNELS, CONTENT_STATUSES, content } from "@/lib/db/schema";
import { amount, isUuid, isoDate, oneOf, str, uuidOrNull } from "@/lib/forms";

export async function addContent(form: FormData) {
  await requireUser();
  const title = str(form, "title", 200);
  if (!title) redirect("/admin/marketing?flash=invalid");
  await db.insert(content).values({
    title,
    channel: oneOf(form, "channel", CONTENT_CHANNELS, "facebook"),
    status: oneOf(form, "status", CONTENT_STATUSES, "idea"),
    publishOn: isoDate(form, "publishOn"),
    projectId: uuidOrNull(form, "projectId"),
    budgetCents: amount(form, "budget") ?? 0,
    notes: str(form, "notes", 4000),
  });
  redirect("/admin/marketing?flash=created");
}

export async function updateContent(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/marketing");
  await db
    .update(content)
    .set({
      status: oneOf(form, "status", CONTENT_STATUSES, "idea"),
      publishOn: isoDate(form, "publishOn"),
      url: str(form, "url", 500),
    })
    .where(eq(content.id, id));
  redirect("/admin/marketing?flash=saved");
}

export async function deleteContent(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.delete(content).where(eq(content.id, id));
  redirect("/admin/marketing?flash=deleted");
}
