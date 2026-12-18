/** Excel's plain "CSV" is Windows-1252, its "CSV UTF-8" is not: accept both. */
export function decodeCsv(bytes: ArrayBuffer | Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

/**
 * Reads CSV as Excel writes it here: ";" "," or tab, quoted fields, optional BOM.
 * Column names are matched without case or accents ("Référence" is "reference").
 */
export function parseCsv(input: string): Record<string, string>[] {
  const text = input.replace(/^\uFEFF/, "");
  const header = text.slice(0, text.indexOf("\n") === -1 ? undefined : text.indexOf("\n"));
  const delimiter = [";", "\t", ","].sort((a, b) => header.split(b).length - header.split(a).length)[0];

  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') field += c;
      else if (text[i + 1] === '"') {
        field += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && field === "") quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }

  const filled = rows.filter((r) => r.some((v) => v.trim() !== ""));
  if (filled.length < 2) return [];
  const names = filled[0].map((n) => n.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLowerCase());
  return filled.slice(1).map((r) => Object.fromEntries(names.map((name, i) => [name, (r[i] ?? "").trim()])));
}

function escapeCell(value: unknown): string {
  let text = value == null ? "" : String(value);
  // A cell starting with = + - @ would run as a formula in Excel.
  if (/^[=+\-@\t\r]/.test(text) && !/^-?\d+([.,]\d+)?$/.test(text)) text = `'${text}`;
  return /[";\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** ";"-separated with a BOM, so French Excel opens it correctly. */
export function toCsv(header: string[], rows: unknown[][]): string {
  return `\uFEFF${[header, ...rows].map((r) => r.map(escapeCell).join(";")).join("\r\n")}\r\n`;
}
