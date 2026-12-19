import { and, asc, count, desc, eq } from "drizzle-orm";
import { Download, Plus, Upload } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { searchCondition } from "@/lib/catalog";
import { db } from "@/lib/db";
import { categories, products } from "@/lib/db/schema";
import { formatDZD } from "@/lib/money";
import { imageUrl } from "@/lib/product";
import { importCsv } from "./actions";
import { CatalogStats, SalesStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Produits" };

const PER_PAGE = 50;

export default async function Products({ searchParams }: PageProps<"/admin/produits">) {
  await requireUser();
  const search = await searchParams;
  const q = String(search.q ?? "").trim().slice(0, 60);
  const outOfStock = search.stock === "out";
  const kind = search.type === "service" ? "service" : "product";
  const page = Math.max(1, Number(search.page) || 1);
  const where = and(eq(products.kind, kind), q ? searchCondition(q) : undefined, outOfStock ? and(eq(products.stock, 0), eq(products.active, true)) : undefined);

  const [rows, [{ total }]] = await Promise.all([
    db
      .select({ product: products, category: categories.nameFr })
      .from(products)
      .leftJoin(categories, eq(categories.id, products.categoryId))
      .where(where)
      .orderBy(desc(products.createdAt), asc(products.id))
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE),
    db.select({ total: count() }).from(products).where(where),
  ]);
  const link = (p: number) => `/admin/produits?${new URLSearchParams({ type: kind, ...(q && { q }), ...(outOfStock && { stock: "out" }), page: String(p) })}`;

  return (
    <>
      <PageHeader title={kind === "service" ? "Services" : "Produits"} subtitle={`${total} ${kind === "service" ? "service(s), proposés sur la page devis" : "produit(s)"}`}>
        <form className="flex gap-2">
          <input type="hidden" name="type" value={kind} />
          <input name="q" defaultValue={q} placeholder="Nom, marque, référence" className="adm-input w-56" />
          <button type="submit" className="adm-btn">
            Chercher
          </button>
        </form>
        <a href="/admin/produits/export" className="adm-btn">
          <Download className="size-4" />
          CSV
        </a>
        <Link href={`/admin/produits/nouveau?type=${kind}`} className="adm-btn adm-btn-primary">
          <Plus className="size-4" />
          {kind === "service" ? "Nouveau service" : "Nouveau produit"}
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <CatalogStats />
      <SalesStats />
      <div className="mb-4 flex gap-2">
        {(["product", "service"] as const).map((k) => (
          <Link key={k} href={`/admin/produits?type=${k}`} className={`adm-btn ${kind === k ? "adm-btn-dark" : ""}`}>
            {k === "product" ? "Produits" : "Services"}
          </Link>
        ))}
      </div>

      {outOfStock && (
        <p className="mb-3 text-sm">
          Produits en rupture uniquement ·{" "}
          <Link href="/admin/produits" className="font-semibold text-accent">
            tout afficher
          </Link>
        </p>
      )}

      <Table head={["", "Produit", "Catégorie", "Prix TTC", "Stock", "État"]}>
        {rows.map(({ product: p, category }) => (
          <tr key={p.id}>
            <td className="w-14">
              <div className="size-11 overflow-hidden rounded-lg bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {p.images[0] && <img src={imageUrl(p.images[0])} alt="" className="size-full object-cover" />}
              </div>
            </td>
            <td>
              <Link href={`/admin/produits/${p.id}`} className="font-semibold hover:text-accent">
                {p.name}
              </Link>
              <div className="adm-muted text-xs">{[p.brand, p.sku].filter(Boolean).join(" · ")}</div>
            </td>
            <td>{category ?? "—"}</td>
            <td className="whitespace-nowrap font-semibold">{formatDZD(p.priceCents)}</td>
            <td>{p.stock === null ? <span className="adm-muted">sur commande</span> : <Badge tone={p.stock === 0 ? "red" : p.stock <= 3 ? "orange" : "green"}>{p.stock}</Badge>}</td>
            <td>
              <div className="flex gap-1.5">
                <Badge tone={p.active ? "green" : "gray"}>{p.active ? "En ligne" : "Masqué"}</Badge>
                {p.featured && <Badge tone="orange">Vedette</Badge>}
              </div>
            </td>
          </tr>
        ))}
      </Table>
      {rows.length === 0 && <Empty>Aucun produit. Ajoutez-en un, ou importez un fichier CSV ci-dessous.</Empty>}

      {total > PER_PAGE && (
        <nav className="mt-4 flex justify-center gap-3">
          {page > 1 && (
            <Link href={link(page - 1)} className="adm-btn">
              Précédent
            </Link>
          )}
          {page * PER_PAGE < total && (
            <Link href={link(page + 1)} className="adm-btn">
              Suivant
            </Link>
          )}
        </nav>
      )}

      <Card title="Importer un fichier CSV" className="mt-5">
        <p className="adm-muted mb-3 text-sm">
          Colonnes : <code>nom</code>, <code>prix</code> (DA TTC), puis <code>référence</code>, <code>marque</code>, <code>catégorie</code>, <code>quantité</code>, <code>garantie</code> (mois), <code>état</code>, <code>résumé</code>,{" "}
          <code>description</code>. Les noms anglais du fichier exporté conviennent aussi. Une référence déjà connue met à jour le produit existant.
        </p>
        <form action={importCsv} className="flex flex-wrap items-center gap-3">
          <input type="file" name="file" accept=".csv,text/csv" required className="text-sm" />
          <Submit className="adm-btn adm-btn-dark">
            <Upload className="size-4" />
            Importer
          </Submit>
        </form>
      </Card>
    </>
  );
}
