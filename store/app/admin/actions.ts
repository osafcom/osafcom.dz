"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { createSession, destroySession } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { str } from "@/lib/forms";
import { hashPassword, verifyPassword } from "@/lib/password";
import { allow, clientIp } from "@/lib/rate-limit";

export async function login(form: FormData) {
  const email = str(form, "email", 200).toLowerCase();
  const password = String(form.get("password") ?? "").slice(0, 200);
  const ip = await clientIp();
  const within = (await allow(`login-ip:${ip}`, 20, 900)) && (await allow(`login:${email}`, 8, 900));
  if (!within) redirect("/admin/login?flash=rate");

  const [user] = await db.select().from(users).where(eq(users.email, email));
  // Hash even when the account does not exist, so timing does not reveal which e-mails are registered.
  const valid = user ? await verifyPassword(password, user.passwordHash) : (await hashPassword(password), false);
  if (!user || !valid || !user.active) redirect("/admin/login?flash=credentials");

  await db.update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, user.id));
  await createSession(user.id);
  redirect("/admin");
}

export async function logout() {
  await destroySession();
  redirect("/admin/login");
}
