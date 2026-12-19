import "server-only";
import { eq, inArray } from "drizzle-orm";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { z } from "zod";
import { db } from "./db";
import { pushSubscriptions, settings } from "./db/schema";

// Notifications on the team's phones (the Hub installed as an app). The key pair is made on the
// first use and kept in the database; nothing needs configuring.

type Vapid = { publicKey: string; privateKey: string };

async function vapid(): Promise<Vapid> {
  const read = async () => (await db.select().from(settings).where(eq(settings.key, "vapid")))[0]?.value as Vapid | undefined;
  const existing = await read();
  if (existing) return existing;
  await db.insert(settings).values({ key: "vapid", value: generateVAPIDKeys() }).onConflictDoNothing();
  return (await read())!;
}

export const publicPushKey = async () => (await vapid()).publicKey;

export const subscriptionInput = z.object({
  endpoint: z.url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});

export async function saveSubscription(userId: string, raw: unknown, userAgent: string): Promise<boolean> {
  const parsed = subscriptionInput.safeParse(raw);
  if (!parsed.success || !parsed.data.endpoint.startsWith("https://")) return false;
  const { endpoint, keys } = parsed.data;
  const row = { userId, endpoint, p256dh: keys.p256dh, auth: keys.auth, userAgent: userAgent.slice(0, 200) };
  await db.insert(pushSubscriptions).values(row).onConflictDoUpdate({ target: pushSubscriptions.endpoint, set: row });
  return true;
}

export async function removeSubscription(endpoint: string): Promise<void> {
  await db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, endpoint));
}

/** Sends to every phone of the team. Never throws: a notification must not fail an order. */
export async function pushTeam(title: string, body: string, url = "/admin", onlyUserId?: string): Promise<number> {
  try {
    const rows = await db.select().from(pushSubscriptions).where(onlyUserId ? eq(pushSubscriptions.userId, onlyUserId) : undefined);
    if (!rows.length) return 0;
    const keys = await vapid();
    const gone: string[] = [];
    let sent = 0;
    await Promise.all(
      rows.map(async (s) => {
        try {
          await sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify({ title, body: body.slice(0, 180), url }),
            { vapidDetails: { subject: "mailto:contact@osafcom.dz", ...keys }, TTL: 24 * 3600, urgency: "high", timeout: 10_000 },
          );
          sent++;
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410) gone.push(s.id); // the phone dropped the subscription
          else console.warn("push failed", status ?? (error as Error).message);
        }
      }),
    );
    if (gone.length) await db.delete(pushSubscriptions).where(inArray(pushSubscriptions.id, gone));
    return sent;
  } catch (error) {
    console.warn("push failed", (error as Error).message);
    return 0;
  }
}
