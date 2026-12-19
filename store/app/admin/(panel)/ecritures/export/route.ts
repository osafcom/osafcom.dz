import { accountName } from "@/lib/accounting/chart";
import { loadJournal } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";

/** The year's journal, one line per account movement, for the accountant. */
export async function GET(request: Request) {
  await requireUser();
  const year = new URL(request.url).searchParams.get("annee") ?? "";
  const { entries } = await loadJournal();
  const rows = entries
    .filter((e) => e.date.startsWith(/^\d{4}$/.test(year) ? year : ""))
    .flatMap((e) => e.lines.map((l) => [e.date, e.label, l.account, accountName(l.account), l.debit ? (l.debit / 100).toFixed(2) : "", l.credit ? (l.credit / 100).toFixed(2) : ""]));
  return new Response(toCsv(["Date", "Libellé", "Compte", "Intitulé", "Débit", "Crédit"], rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="journal-${year || "complet"}.csv"` },
  });
}
