import { accountName } from "@/lib/accounting/chart";
import { loadJournal } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { csvAmount } from "@/lib/money";

/** The year's journal, one line per account movement, for the accountant. */
export async function GET(request: Request) {
  await requireUser();
  const year = new URL(request.url).searchParams.get("annee") ?? "";
  const { entries } = await loadJournal();
  const rows = entries
    .filter((e) => e.date.startsWith(/^\d{4}$/.test(year) ? year : ""))
    .flatMap((e) => e.lines.map((l) => [e.date, e.label, l.account, accountName(l.account), l.debit ? csvAmount(l.debit) : "", l.credit ? csvAmount(l.credit) : ""]));
  return new Response(toCsv(["Date", "Libellé", "Compte", "Intitulé", "Débit", "Crédit"], rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="journal-${year || "complet"}.csv"` },
  });
}
