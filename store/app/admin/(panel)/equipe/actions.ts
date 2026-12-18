"use server";

import { and, count, eq, ne } from "drizzle-orm";
import { redirect } from "next/navigation";
import { createSession, destroyUserSessions, requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { isUuid, oneOf, str } from "@/lib/forms";
import { MIN_PASSWORD_LENGTH, hashPassword, verifyPassword } from "@/lib/password";

const password = (form: FormData, key: string) => String(form.get(key) ?? "").slice(0, 200);

export async function addUser(form: FormData) {
  await requireOwner();
  const email = str(form, "email", 200).toLowerCase();
  const name = str(form, "name", 100);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) redirect("/admin/equipe?flash=invalid");
  if (password(form, "password").length < MIN_PASSWORD_LENGTH) redirect("/admin/equipe?flash=short");
  const [created] = await db
    .insert(users)
    .values({ email, name, role: oneOf(form, "role", ["owner", "staff"] as const, "staff"), passwordHash: await hashPassword(password(form, "password")) })
    .onConflictDoNothing()
    .returning({ id: users.id });
  redirect(`/admin/equipe?flash=${created ? "created" : "duplicate"}`);
}

export async function setActive(form: FormData) {
  await requireOwner();
  const id = str(form, "id");
  const active = str(form, "active") === "1";
  if (!isUuid(id)) redirect("/admin/equipe");
  if (!active) {
    const [{ n }] = await db
      .select({ n: count() })
      .from(users)
      .where(and(eq(users.role, "owner"), eq(users.active, true), ne(users.id, id)));
    if (!n) redirect("/admin/equipe?flash=last");
    await destroyUserSessions(id);
  }
  await db.update(users).set({ active }).where(eq(users.id, id));
  redirect("/admin/equipe?flash=saved");
}

export async function resetPassword(form: FormData) {
  const me = await requireOwner();
  const id = str(form, "id");
  if (!isUuid(id) || id === me.id) redirect("/admin/equipe?flash=invalid");
  if (password(form, "password").length < MIN_PASSWORD_LENGTH) redirect("/admin/equipe?flash=short");
  await db.update(users).set({ passwordHash: await hashPassword(password(form, "password")) }).where(eq(users.id, id));
  await destroyUserSessions(id);
  redirect("/admin/equipe?flash=password");
}

export async function changeOwnPassword(form: FormData) {
  const me = await requireUser();
  const [user] = await db.select().from(users).where(eq(users.id, me.id));
  if (!(await verifyPassword(password(form, "current"), user.passwordHash))) redirect("/admin/equipe?flash=wrong");
  if (password(form, "next").length < MIN_PASSWORD_LENGTH) redirect("/admin/equipe?flash=short");
  await db.update(users).set({ passwordHash: await hashPassword(password(form, "next")) }).where(eq(users.id, me.id));
  // Sign out everywhere else, then open a fresh session here.
  await destroyUserSessions(me.id);
  await createSession(me.id);
  redirect("/admin/equipe?flash=password");
}
