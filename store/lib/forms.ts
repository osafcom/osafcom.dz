import { parseDZD } from "./money";

export const str = (form: FormData, key: string, max = 2000) => String(form.get(key) ?? "").trim().slice(0, max);

export function oneOf<T extends string>(form: FormData, key: string, values: readonly T[], fallback: T): T {
  const value = str(form, key);
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function int(form: FormData, key: string, fallback = 0, min = 0, max = 1_000_000): number {
  const value = Number.parseInt(str(form, key), 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

/** An amount typed in dinars, as centimes; null when left empty or unreadable. */
export const amount = (form: FormData, key: string) => parseDZD(str(form, key));

export function isoDate(form: FormData, key: string): string | null {
  const value = str(form, key);
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) ? value : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuidOrNull(form: FormData, key: string): string | null {
  const value = str(form, key);
  return UUID.test(value) ? value : null;
}

export const isUuid = (value: string) => UUID.test(value);

/** Today's date in Algiers, as YYYY-MM-DD. */
export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Algiers" }).format(new Date());

export function formatDate(value: Date | string | null | undefined, withTime = false): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-DZ", {
    timeZone: "Africa/Algiers",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } : {}),
  }).format(typeof value === "string" ? new Date(value.length === 10 ? `${value}T12:00:00` : value) : value);
}

/** Parses the "Label : value" lines of the specification box. */
export function parseSpecs(input: string): { label: string; value: string }[] {
  return input
    .split("\n")
    .map((line) => {
      const i = line.indexOf(":");
      return i < 1 ? null : { label: line.slice(0, i).trim(), value: line.slice(i + 1).trim() };
    })
    .filter((s): s is { label: string; value: string } => !!s && !!s.label && !!s.value)
    .slice(0, 60);
}
