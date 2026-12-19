"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CLAIM_STATUSES, warranties, warrantyClaims } from "@/lib/db/schema";
import { isUuid, oneOf, str } from "@/lib/forms";

export async function openClaim(form: FormData) {
  await requireUser();
  const warrantyId = str(form, "warrantyId");
  const description = str(form, "description", 2000);
  if (!isUuid(warrantyId) || !description) redirect("/admin/garanties?flash=invalid");
  await db.insert(warrantyClaims).values({ warrantyId, description });
  redirect("/admin/garanties?flash=created");
}

export async function updateClaim(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (!isUuid(id)) redirect("/admin/garanties");
  await db
    .update(warrantyClaims)
    .set({ status: oneOf(form, "status", CLAIM_STATUSES, "open"), resolution: str(form, "resolution", 2000), updatedAt: new Date() })
    .where(eq(warrantyClaims.id, id));
  redirect("/admin/garanties?flash=saved");
}

export async function setSerial(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.update(warranties).set({ serial: str(form, "serial", 80) }).where(eq(warranties.id, id));
  redirect("/admin/garanties?flash=saved");
}
