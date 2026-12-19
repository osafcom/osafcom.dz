import "server-only";
import { createPrivateKey, createPublicKey, generateKeyPairSync, sign, verify } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "../db";
import { settings } from "../db/schema";

// Each issued document is signed (Ed25519) with a key only this server holds. The QR code on it
// opens the stored original, and the signature shows the stored copy has not been altered since.
// This is proof of authenticity, not a qualified electronic signature under law 15-04.

type Keys = { publicKey: string; privateKey: string };

async function keys(): Promise<Keys> {
  const read = async () => (await db.select().from(settings).where(eq(settings.key, "signing")))[0]?.value as Keys | undefined;
  const existing = await read();
  if (existing) return existing;
  const pair = generateKeyPairSync("ed25519", { publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
  await db.insert(settings).values({ key: "signing", value: pair }).onConflictDoNothing();
  return (await read())!; // another request may have created it first
}

/** JSON with sorted keys: the database does not keep their order. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object)
      .filter((k) => object[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(object[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

const payload = (doc: { kind: string; number: string; data: unknown }) => Buffer.from(canonical({ kind: doc.kind, number: doc.number, data: doc.data }));

export async function signDocument(doc: { kind: string; number: string; data: unknown }): Promise<string> {
  const { privateKey } = await keys();
  return sign(null, payload(doc), createPrivateKey(privateKey)).toString("base64url");
}

export async function verifyDocument(doc: { kind: string; number: string; data: unknown; signature: string }): Promise<boolean> {
  const { publicKey } = await keys();
  return verify(null, payload(doc), createPublicKey(publicKey), Buffer.from(doc.signature, "base64url"));
}

/** A short form of the signature, printed on the document. */
export const fingerprint = (signature: string) => signature.slice(0, 16).replace(/(.{4})(?=.)/g, "$1 ");
