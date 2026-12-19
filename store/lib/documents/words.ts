// Amounts in French words, as an Algerian invoice must state them.

const UNITS = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize"];
const TENS = ["", "dix", "vingt", "trente", "quarante", "cinquante", "soixante"];

/** 0-99. `final` says nothing follows, which is when "quatre-vingts" keeps its s. */
function underHundred(n: number, final: boolean): string {
  if (n <= 16) return UNITS[n];
  if (n < 20) return `dix-${UNITS[n - 10]}`;
  if (n < 70) {
    const [t, u] = [Math.floor(n / 10), n % 10];
    return u === 0 ? TENS[t] : u === 1 ? `${TENS[t]} et un` : `${TENS[t]}-${UNITS[u]}`;
  }
  if (n < 80) return n === 71 ? "soixante et onze" : `soixante-${underHundred(n - 60, false)}`;
  if (n === 80) return final ? "quatre-vingts" : "quatre-vingt";
  return `quatre-vingt-${underHundred(n - 80, false)}`;
}

function underThousand(n: number, final: boolean): string {
  const [h, rest] = [Math.floor(n / 100), n % 100];
  if (!h) return underHundred(rest, final);
  const hundred = h === 1 ? "cent" : `${UNITS[h]} cent${rest === 0 && final ? "s" : ""}`;
  return rest ? `${hundred} ${underHundred(rest, final)}` : hundred;
}

export function numberToWords(n: number): string {
  if (n === 0) return "zéro";
  const parts: string[] = [];
  for (const [value, name] of [[1_000_000_000, "milliard"], [1_000_000, "million"]] as const) {
    const count = Math.floor(n / value) % 1000;
    if (count) parts.push(`${underThousand(count, true)} ${name}${count > 1 ? "s" : ""}`);
  }
  const thousands = Math.floor(n / 1000) % 1000;
  if (thousands) parts.push(thousands === 1 ? "mille" : `${underThousand(thousands, false)} mille`);
  if (n % 1000) parts.push(underThousand(n % 1000, true));
  return parts.join(" ");
}

/** "Cent soixante-douze mille quatre cents dinars algériens et cinquante centimes" */
export function amountInWords(cents: number): string {
  const dinars = Math.floor(cents / 100);
  const centimes = cents % 100;
  const words = numberToWords(dinars);
  // "un million de dinars", but "un million cinq cents dinars".
  const of = dinars >= 1_000_000 && dinars % 1_000_000 === 0 ? " de" : "";
  const text = `${words}${of} dinar${dinars > 1 ? "s" : ""} algérien${dinars > 1 ? "s" : ""}${centimes ? ` et ${numberToWords(centimes)} centime${centimes > 1 ? "s" : ""}` : ""}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}
