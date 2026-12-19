import { and, asc, desc, eq, gte, ilike, inArray, lt, lte, notInArray, or, sql } from "drizzle-orm";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { clients, warranties, warrantyClaims } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { CLAIM_STATUS } from "@/lib/labels";
import { openClaim, updateClaim } from "./actions";
import { CareStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Garanties" };

const VIEWS = { active: "En cours", ending: "Fin dans 60 jours", ended: "Terminées" } as const;
const CLOSED = ["replaced", "rejected", "closed"] as const;

export default async function WarrantiesPage({ searchParams }: PageProps<"/admin/garanties">) {
  await requireUser();
  const search = await searchParams;
  const view = (String(search.vue ?? "active") in VIEWS ? String(search.vue ?? "active") : "active") as keyof typeof VIEWS;
  const q = String(search.q ?? "").trim().slice(0, 80);
  const day = today();
  const soon = new Date(Date.parse(`${day}T12:00:00Z`) + 60 * 86_400_000).toISOString().slice(0, 10);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const period = view === "ended" ? lt(warranties.endsOn, day) : view === "ending" ? and(gte(warranties.endsOn, day), lte(warranties.endsOn, soon)) : gte(warranties.endsOn, day);
  const [rows, claims] = await Promise.all([
    db
      .select({ w: warranties, client: clients.name })
      .from(warranties)
      .leftJoin(clients, eq(clients.id, warranties.clientId))
      .where(q ? or(ilike(warranties.serial, like), ilike(warranties.name, like), ilike(clients.name, like)) : period)
      .orderBy(view === "ended" ? desc(warranties.endsOn) : asc(warranties.endsOn))
      .limit(300),
    db
      .select({ claim: warrantyClaims, w: warranties, client: clients.name })
      .from(warrantyClaims)
      .innerJoin(warranties, eq(warranties.id, warrantyClaims.warrantyId))
      .leftJoin(clients, eq(clients.id, warranties.clientId))
      .where(notInArray(warrantyClaims.status, [...CLOSED]))
      .orderBy(asc(warrantyClaims.openedAt))
      .limit(50),
  ]);
  const claimed = rows.length
    ? await db
        .select({ id: warrantyClaims.warrantyId, n: sql<number>`count(*)::int` })
        .from(warrantyClaims)
        .where(inArray(warrantyClaims.warrantyId, rows.map((r) => r.w.id)))
        .groupBy(warrantyClaims.warrantyId)
    : [];

  return (
    <>
      <PageHeader title="Garanties" subtitle="Ouvertes automatiquement à chaque livraison.">
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="N° de série, article, client" aria-label="Rechercher" className="adm-input !w-60" />
          <button type="submit" className="adm-btn" aria-label="Rechercher">
            <Search className="size-4" />
          </button>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <CareStats view="warranties" />

      {claims.length > 0 && (
        <Card title={`Réclamations en cours (${claims.length})`} className="mb-5">
          <ul className="grid gap-3">
            {claims.map(({ claim, w, client }) => (
              <li key={claim.id} className="rounded-xl border border-black/10 p-3 text-sm">
                <p>
                  <strong>{w.name}</strong>
                  {w.serial && ` · ${w.serial}`} <span className="adm-muted">· {client} · {formatDate(claim.openedAt)}</span>
                </p>
                <p className="my-1">{claim.description}</p>
                <form action={updateClaim} className="mt-2 flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={claim.id} />
                  <select name="status" defaultValue={claim.status} className="adm-input !w-auto" aria-label="État">
                    {Object.entries(CLAIM_STATUS).map(([value, { label }]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <input name="resolution" defaultValue={claim.resolution} placeholder="Suite donnée" aria-label="Suite donnée" className="adm-input min-w-48 flex-1" />
                  <Submit className="adm-btn">Enregistrer</Submit>
                </form>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {!q && (
        <div className="mb-4 flex flex-wrap gap-2">
          {Object.entries(VIEWS).map(([value, label]) => (
            <Link key={value} href={`/admin/garanties?vue=${value}`} className={`adm-btn ${view === value ? "adm-btn-dark" : ""}`}>
              {label}
            </Link>
          ))}
        </div>
      )}
      {rows.length === 0 ? (
        <Card>
          <Empty>Aucune garantie dans cette liste.</Empty>
        </Card>
      ) : (
        <Table head={["Article", "N° de série", "Client", "Début", "Fin", "SAV"]}>
          {rows.map(({ w, client }) => (
            <tr key={w.id}>
              <td>
                {w.orderId ? (
                  <Link href={`/admin/commandes/${w.orderId}`} className="font-semibold hover:text-accent">
                    {w.name}
                  </Link>
                ) : (
                  w.name
                )}
              </td>
              <td className="font-mono text-xs">{w.serial || "—"}</td>
              <td>{w.clientId ? <Link href={`/admin/clients/${w.clientId}`}>{client}</Link> : "—"}</td>
              <td className="whitespace-nowrap">{formatDate(w.startsOn)}</td>
              <td className="whitespace-nowrap">
                <Badge tone={w.endsOn < day ? "gray" : w.endsOn <= soon ? "orange" : "green"}>{formatDate(w.endsOn)}</Badge>
              </td>
              <td>
                <details>
                  <summary className="cursor-pointer text-sm font-semibold text-accent">
                    Réclamation{claimed.find((c) => c.id === w.id) ? ` (${claimed.find((c) => c.id === w.id)!.n})` : ""}
                  </summary>
                  <form action={openClaim} className="mt-2 grid gap-2">
                    <input type="hidden" name="warrantyId" value={w.id} />
                    <textarea name="description" rows={2} required placeholder="Panne constatée" aria-label="Panne constatée" className="adm-input" />
                    <Submit className="adm-btn">Ouvrir</Submit>
                  </form>
                </details>
              </td>
            </tr>
          ))}
        </Table>
      )}
    </>
  );
}
