import { randomInt } from "node:crypto";

export function slugify(input: string): string {
  const slug = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\u0621-\u064a]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80)
    .replace(/-+$/g, "");
  return slug || "item";
}

// No 0/O/1/I/L: these references are read out on the phone.
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

export function reference(prefix: string, length = 6): string {
  let code = "";
  for (let i = 0; i < length; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return `${prefix}-${code}`;
}

/** Normalises an Algerian phone number to +213XXXXXXXXX, or returns null. */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/[\s().-]/g, "");
  if (digits.startsWith("+213")) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith("00213")) digits = `0${digits.slice(5)}`;
  // Mobile: 05/06/07 + 8 digits. Landline: 02/03/04 + 7 digits.
  if (/^0[567]\d{8}$/.test(digits) || /^0[234]\d{7}$/.test(digits)) return `+213${digits.slice(1)}`;
  return null;
}

export function displayPhone(phone: string): string {
  const local = phone.startsWith("+213") ? `0${phone.slice(4)}` : phone;
  return local.length === 10 ? local.replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4") : local;
}
