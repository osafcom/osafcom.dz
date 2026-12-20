import { requireUser } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { monthFrom, monthTransactions } from "@/lib/finance";
import { TX_CATEGORY, TX_METHOD } from "@/lib/labels";
import { csvAmount } from "@/lib/money";

export async function GET(request: Request) {
  await requireUser();
  const month = monthFrom(new URL(request.url).searchParams.get("mois"));
  const rows = await monthTransactions(month);
  const csv = toCsv(
    ["date", "sens", "categorie", "moyen", "montant", "statut", "commande", "projet", "libelle", "reference"],
    rows.map(({ tx, order, project }) => [
      tx.occurredOn,
      tx.direction === "in" ? "entrée" : "sortie",
      TX_CATEGORY[tx.category],
      TX_METHOD[tx.method],
      csvAmount((tx.direction === "in" ? 1 : -1) * tx.amountCents),
      tx.status === "cancelled" ? "annulée" : "",
      order,
      project,
      tx.note,
      tx.reference,
    ]),
  );
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="finances-${month}.csv"` },
  });
}
