import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const MAX_BYTES = 10 * 1024 * 1024;
const SAFE_NAME = /^[a-z0-9-]+\.webp$/;

const mediaDir = () => path.join(process.env.DATA_DIR || path.join(process.cwd(), "data"), "media");

/** Re-encodes an upload to WebP (max 1600px), which also strips metadata. Returns the file name. */
export async function saveImage(file: File): Promise<string> {
  if (file.size > MAX_BYTES) throw new Error("image-too-large");
  const input = Buffer.from(await file.arrayBuffer());
  const output = await sharp(input, { limitInputPixels: 50_000_000 })
    .rotate()
    .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer();
  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.webp`;
  await mkdir(mediaDir(), { recursive: true });
  await writeFile(path.join(mediaDir(), name), output);
  return name;
}

export async function readImage(name: string): Promise<Buffer | null> {
  if (!SAFE_NAME.test(name)) return null;
  try {
    return await readFile(path.join(mediaDir(), name));
  } catch {
    return null;
  }
}

export async function deleteImage(name: string): Promise<void> {
  if (SAFE_NAME.test(name)) await unlink(path.join(mediaDir(), name)).catch(() => {});
}
