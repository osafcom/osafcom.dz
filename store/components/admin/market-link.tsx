import { desc, eq, notInArray } from "drizzle-orm";
import { Gavel } from "lucide-react";
import Link from "next/link";
import { attachOrder, detachOrder } from "@/app/admin/(panel)/marches/actions";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { STAGE } from "@/lib/markets";
import { Submit } from "./buttons";
import { Card } from "./ui";

/** On an order: the public tender it executes, or the means to say so. */
export async function MarketLink({ orderId, marketId, clientId }: { orderId: string; marketId: string | null; clientId: string | null }) {
  const list = await db.select({ id: markets.id, title: markets.title, authority: markets.authority, stage: markets.stage, clientId: markets.clientId }).from(markets).where(marketId ? eq(markets.id, marketId) : notInArray(markets.stage, ["lost", "abandoned"])).orderBy(desc(markets.createdAt)).limit(100);
  if (!list.length) return null;
  const current = marketId ? list[0] : null;
  const choices = [...list].sort((a, b) => Number(b.clientId === clientId) - Number(a.clientId === clientId));
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          <Gavel className="size-4" />
          Marché public
        </span>
      }
    >
      {current ? (
        <>
          <Link href={`/admin/marches/${current.id}?onglet=ventes`} className="font-semibold hover:text-accent">
            {current.title}
          </Link>
          <p className="adm-muted text-sm">
            {current.authority} · {STAGE[current.stage]}
          </p>
          <form action={detachOrder} className="mt-2">
            <input type="hidden" name="id" value={current.id} />
            <input type="hidden" name="orderId" value={orderId} />
            <input type="hidden" name="from" value="order" />
            <Submit className="adm-muted text-xs hover:text-rose-700" confirm="Détacher cette commande du marché ?">
              Détacher du marché
            </Submit>
          </form>
        </>
      ) : (
        <form action={attachOrder} className="grid gap-2">
          <input type="hidden" name="orderId" value={orderId} />
          <input type="hidden" name="from" value="order" />
          <select name="id" className="adm-input" aria-label="Marché">
            {choices.map((m) => (
              <option key={m.id} value={m.id}>
                {m.authority.slice(0, 30)} — {m.title.slice(0, 50)}
              </option>
            ))}
          </select>
          <Submit className="adm-btn">Rattacher au marché</Submit>
        </form>
      )}
    </Card>
  );
}
