import "server-only";
import { createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { settings } from "../db/schema";

// A small self-hosted CAPTCHA, as SATIM asks before its payment page. Digits are drawn as strokes,
// not as text, and the answer is only ever checked against a signature.

async function secret(): Promise<Buffer> {
  const read = async () => (await db.select().from(settings).where(eq(settings.key, "captcha")))[0]?.value as { key: string } | undefined;
  const existing = await read();
  if (existing) return Buffer.from(existing.key, "base64");
  await db.insert(settings).values({ key: "captcha", value: { key: randomBytes(32).toString("base64") } }).onConflictDoNothing();
  return Buffer.from((await read())!.key, "base64");
}

const sign = async (answer: string, expires: number, scope: string) => createHmac("sha256", await secret()).update(`${answer}|${expires}|${scope}`).digest("base64url");

// Segments of a digit on a 10 × 18 grid.
const SEGMENTS: [number, number, number, number][] = [
  [1, 1, 9, 1], [9, 1, 9, 9], [9, 9, 9, 17], [1, 17, 9, 17], [1, 9, 1, 17], [1, 1, 1, 9], [1, 9, 9, 9],
];
const DIGITS = ["012345", "12", "01643", "01623", "5612", "05623", "056234", "012", "0123456", "012356"];

export function captchaImage(answer: string): string {
  const jitter = () => (randomInt(0, 200) - 100) / 80;
  const strokes = [...answer]
    .map((digit, i) => {
      const x = 12 + i * 26 + jitter() * 2;
      const y = 9 + jitter() * 3;
      const tilt = jitter() * 7;
      const path = [...DIGITS[Number(digit)]]
        .map((s) => {
          const [x1, y1, x2, y2] = SEGMENTS[Number(s)];
          return `M${(x + x1 + jitter()).toFixed(1)} ${(y + y1 * 1.3 + jitter()).toFixed(1)}L${(x + x2 + jitter()).toFixed(1)} ${(y + y2 * 1.3 + jitter()).toFixed(1)}`;
        })
        .join("");
      return `<path d="${path}" transform="rotate(${tilt.toFixed(1)} ${x + 5} ${y + 12})"/>`;
    })
    .join("");
  const noise = Array.from({ length: 6 }, () => `M${randomInt(0, 145)} ${randomInt(0, 44)}L${randomInt(0, 145)} ${randomInt(0, 44)}`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 145 44" width="145" height="44"><rect width="145" height="44" rx="8" fill="#fff"/><g fill="none" stroke="#1d1d22" stroke-width="2.4" stroke-linecap="round">${strokes}</g><path d="${noise}" stroke="#f55e11" stroke-width="0.8" opacity="0.6"/></svg>`;
}

/** A new challenge, tied to one payment link so a solved one cannot be spent elsewhere. */
export async function newCaptcha(scope: string, answer = String(randomInt(0, 100_000)).padStart(5, "0")) {
  const expires = Date.now() + 10 * 60_000;
  return { image: `data:image/svg+xml;base64,${Buffer.from(captchaImage(answer)).toString("base64")}`, token: `${expires}.${await sign(answer, expires, scope)}` };
}

export async function checkCaptcha(scope: string, token: string, answer: string): Promise<boolean> {
  const [expires, mac] = token.split(".");
  if (!mac || Number(expires) < Date.now()) return false;
  const expected = Buffer.from(await sign(answer.replace(/\D/g, ""), Number(expires), scope));
  const given = Buffer.from(mac);
  return given.length === expected.length && timingSafeEqual(given, expected);
}
