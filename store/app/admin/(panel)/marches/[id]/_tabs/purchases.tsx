import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { Card, Empty } from "@/components/admin/ui";
import { db } from "@/lib/db";
import { consultations, purchases, suppliers } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import type { MarketSales } from "@/lib/market-sales";
import { formatDZD } from "@/lib/money";
import type { Market } from "./types";

export async function Purchases({ m, sales }: { m: Market; sales: MarketSales }) {
  const [bought, compared] = await Promise.all([
    db.select({ p: purchases, supplier: suppliers.name }).from(purchases).leftJoin(suppliers, eq(suppliers.id, purchases.supplierId)).where(eq(purchases.marketId, m.id)).orderBy(desc(purchases.date)),
    db.select().from(consultations).where(eq(consultations.marketId, m.id)).orderBy(desc(consultations.createdAt)),
  ]);
  const spent = bought.reduce((s, b) => s + b.p.htCents, 0);
  const revenue = Math.round((m.contractCents || sales.orderedCents || m.offerCents) / 1.19);
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[2fr_1fr]">
      <Card title="Achats pour ce marché" action={<Link href={`/admin/achats/nouveau?marche=${m.id}`} className="adm-btn">Ajouter un achat</Link>}>
        {bought.length === 0 ? (
          <Empty>Aucun achat rattaché à ce marché.</Empty>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Achat</th>
                <th className="!text-end">HT</th>
              </tr>
            </thead>
            <tbody>
              {bought.map(({ p, supplier }) => (
                <tr key={p.id}>
                  <td className="whitespace-nowrap">{formatDate(p.date)}</td>
                  <td>
                    <Link href={`/admin/achats/${p.id}`} className="font-semibold hover:text-accent">
                      {p.label}
                    </Link>
                    {supplier && <span className="adm-muted block text-xs">{supplier}</span>}
                  </td>
                  <td className="text-end whitespace-nowrap">{formatDZD(p.htCents)}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td colSpan={2}>Total HT{revenue > 0 && <span className="adm-muted text-xs font-normal"> · marge {formatDZD(revenue - spent)}</span>}</td>
                <td className="text-end whitespace-nowrap">{formatDZD(spent)}</td>
              </tr>
            </tbody>
          </table>
        )}
      </Card>
      <Card title="Comparaisons de prix" action={<Link href={`/admin/consultations?marche=${m.id}`} className="adm-btn">Nouvelle</Link>}>
        {compared.length === 0 ? (
          <Empty>Comparez les offres des fournisseurs avant d’acheter.</Empty>
        ) : (
          <ul className="divide-y divide-black/5 text-sm">
            {compared.map((c) => (
              <li key={c.id} className="py-2">
                <Link href={`/admin/consultations/${c.id}`} className="font-semibold hover:text-accent">
                  {c.title}
                </Link>
                <span className="adm-muted block text-xs">
                  {c.lines.length} ligne(s) · {formatDate(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
