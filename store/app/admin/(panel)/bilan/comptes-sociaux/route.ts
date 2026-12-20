import { loadJournal } from "@/lib/accounting/load";
import { headingOf, valuesOf } from "@/lib/accounting/social";
import { accountsWorkbook } from "@/lib/accounting/social-xlsx";
import { requireUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

/** The annual accounts of a year as a workbook, in French and Arabic. */
export async function GET(request: Request) {
  await requireUser();
  const { facts, accounts, entries } = await loadJournal();
  const year = Number(new URL(request.url).searchParams.get("annee")) || Number(facts.today.slice(0, 4));
  let header = headingOf(accounts, year);
  if (!header) {
    const s = await getSettings();
    const lines = [s.legalName, `${s.legalForm} au capital de ${s.capital} — Label Startup : ${s.startupLabel}`, `Adresse : ${s.addressFr} — BP ${s.bp}`, `RC : ${s.rc}   AI : ${s.ai}   NIF : ${s.nif}   NIS : ${s.nis}`, `Activité : ${s.activity}`, `Tél : ${s.phone}   E-mail : ${s.email}   ${s.website}`];
    header = { fr: lines, ar: lines };
  }
  const file = accountsWorkbook({
    year,
    asOf: `${year}-12-31` < facts.today ? `${year}-12-31` : facts.today,
    now: valuesOf(entries, accounts, year, facts.today),
    before: valuesOf(entries, accounts, year - 1, facts.today),
    header,
  });
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "Content-Disposition": `attachment; filename="Comptes-sociaux-${year}.xlsx"`, "Cache-Control": "private, no-store" },
  });
}
