import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { categoryIcons } from "@/components/store/category-icon";
import { requireUser } from "@/lib/auth";
import { listCategories } from "@/lib/catalog";
import { deleteCategory, saveCategory } from "../produits/actions";
import { CatalogStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Catégories" };

type Row = Awaited<ReturnType<typeof listCategories>>[number];

function Fields({ category }: { category?: Row }) {
  return (
    <>
      <label className="adm-field">
        Nom (français)
        <input name="nameFr" required defaultValue={category?.nameFr} className="adm-input" />
      </label>
      <label className="adm-field">
        Arabe
        <input name="nameAr" dir="rtl" defaultValue={category?.nameAr} className="adm-input" />
      </label>
      <label className="adm-field">
        Anglais
        <input name="nameEn" defaultValue={category?.nameEn} className="adm-input" />
      </label>
      <label className="adm-field">
        Icône
        <select name="icon" defaultValue={category?.icon ?? "box"} className="adm-input">
          {Object.keys(categoryIcons).map((icon) => (
            <option key={icon}>{icon}</option>
          ))}
        </select>
      </label>
      <label className="adm-field">
        Ordre
        <input name="position" type="number" min={0} defaultValue={category?.position ?? 0} className="adm-input" />
      </label>
    </>
  );
}

export default async function Categories({ searchParams }: PageProps<"/admin/categories">) {
  await requireUser();
  const rows = await listCategories();
  const grid = "grid items-end gap-3 sm:grid-cols-3 lg:grid-cols-[1.4fr_1.4fr_1.4fr_1fr_5rem_auto]";
  return (
    <>
      <PageHeader title="Catégories" subtitle="Elles organisent la boutique et la page d’accueil." />
      <Flash searchParams={searchParams} />
      <CatalogStats view="categories" />
      <Card title="Ajouter une catégorie">
        <form action={saveCategory} className={grid}>
          <Fields />
          <Submit>Ajouter</Submit>
        </form>
      </Card>
      <div className="mt-5 grid gap-3">
        {rows.length === 0 && <Empty>Aucune catégorie.</Empty>}
        {rows.map((c) => (
          <Card key={c.id} title={`${c.nameFr} · ${c.count} produit(s) en ligne`}>
            <form action={saveCategory} className={grid}>
              <input type="hidden" name="id" value={c.id} />
              <Fields category={c} />
              <div className="flex gap-2">
                <Submit className="adm-btn adm-btn-dark">Enregistrer</Submit>
              </div>
            </form>
            <form action={deleteCategory} className="mt-2">
              <input type="hidden" name="id" value={c.id} />
              <Submit className="text-xs font-semibold text-rose-700" confirm={`Supprimer la catégorie « ${c.nameFr} » ? Ses produits restent, sans catégorie.`}>
                Supprimer
              </Submit>
            </form>
          </Card>
        ))}
      </div>
    </>
  );
}
