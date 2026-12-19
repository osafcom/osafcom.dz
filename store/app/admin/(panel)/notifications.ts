"use server";

import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { pushTeam, removeSubscription, saveSubscription } from "@/lib/push";

export async function enablePush(subscription: unknown): Promise<boolean> {
  const user = await requireUser();
  return saveSubscription(user.id, subscription, (await headers()).get("user-agent") ?? "");
}

export async function disablePush(endpoint: string): Promise<void> {
  await requireUser();
  await removeSubscription(String(endpoint));
}

export async function testPush(): Promise<boolean> {
  const user = await requireUser();
  return (await pushTeam("OSAFCOM Hub", "Les notifications fonctionnent sur cet appareil.", "/admin/reglages", user.id)) > 0;
}
