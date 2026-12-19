import { asc } from "drizzle-orm";
import { saveProduct } from "@/app/admin/(panel)/produits/actions";
import type { Product } from "@/lib/catalog";
import { db } from "@/lib/db";
import { CONDITIONS, TAX_TYPES, categories } from "@/lib/db/schema";
import { CONDITION } from "@/lib/labels";
import { imageUrl } from "@/lib/product";
import { Submit } from "./buttons";
import { PhotoInput } from "./photo-input";
import { Card } from "./ui";

export async function ProductForm({ product, kind }: { product?: Product; kind?: "product" | "service" }) {
  const options = await db.select().from(categories).orderBy(asc(categories.position), asc(categories.nameFr));
  const dinars = (cents?: number | null) => (cents == null ? "" : cents / 100);

  const area = (name: string, label: string, value: string | undefined, rows: number, dir?: "rtl") => (
    <label className="adm-field">
      {label}
      <textarea name={name} rows={rows} defaultValue={value} dir={dir} className="adm-input" />
    </label>
  );

  return (
    <form action={saveProduct} className="grid items-start gap-5 xl:grid-cols-[1.6fr_1fr]">
      {product && <input type="hidden" name="id" value={product.id} />}
      <div className="grid gap-5">
        <Card title="Fiche produit">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="adm-field">
              Type
              <select name="kind" defaultValue={product?.kind ?? kind ?? "product"} className="adm-input">
                <option value="product">Produit (stock, photos, boutique)</option>
                <option value="service">Service (sur la page devis)</option>
              </select>
            </label>
            <label className="adm-field">
              Unité
              <input name="unit" list="units" maxLength={30} defaultValue={product?.unit ?? (kind === "service" ? "forfait" : "unité")} className="adm-input" />
              <datalist id="units">
                {["unité", "forfait", "heure", "jour", "mois", "an", "poste", "licence", "mètre"].map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </label>
            <label className="adm-field sm:col-span-2">
              Nom *
              <input name="name" required maxLength={200} defaultValue={product?.name} className="adm-input" />
            </label>
            <label className="adm-field">
              Nom en arabe (facultatif)
              <input name="nameAr" dir="rtl" maxLength={200} defaultValue={product?.nameAr} className="adm-input" />
            </label>
            <label className="adm-field">
              Nom en anglais (facultatif)
              <input name="nameEn" maxLength={200} defaultValue={product?.nameEn} className="adm-input" />
            </label>
            <label className="adm-field">
              Marque
              <input name="brand" defaultValue={product?.brand} className="adm-input" />
            </label>
            <label className="adm-field">
              Référence (SKU)
              <input name="sku" defaultValue={product?.sku ?? ""} className="adm-input" />
            </label>
            <label className="adm-field">
              Catégorie
              <select name="categoryId" defaultValue={product?.categoryId ?? ""} className="adm-input">
                <option value="">Aucune</option>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nameFr}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              Adresse (slug)
              <input name="slug" defaultValue={product?.slug} placeholder="créée depuis le nom" className="adm-input" />
            </label>
          </div>
        </Card>

        <Card title="Textes">
          <div className="grid gap-3">
            {area("summaryFr", "Résumé (français)", product?.summaryFr, 2)}
            {area("descriptionFr", "Description (français)", product?.descriptionFr, 6)}
            <details>
              <summary className="text-sm font-semibold">Arabe et anglais (le français s’affiche si vide)</summary>
              <div className="mt-3 grid gap-3">
                {area("summaryAr", "Résumé (arabe)", product?.summaryAr, 2, "rtl")}
                {area("descriptionAr", "Description (arabe)", product?.descriptionAr, 4, "rtl")}
                {area("summaryEn", "Résumé (anglais)", product?.summaryEn, 2)}
                {area("descriptionEn", "Description (anglais)", product?.descriptionEn, 4)}
              </div>
            </details>
            {area("specs", "Caractéristiques, une par ligne : « Processeur : Core i5 »", product?.specs.map((s) => `${s.label} : ${s.value}`).join("\n"), 5)}
          </div>
        </Card>

        <Card title="Photos">
          {!!product?.images.length && (
            <ul className="mb-3 flex flex-wrap gap-3">
              {product.images.map((image, i) => (
                <li key={image} className="grid w-28 gap-1 text-xs">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(image)} alt="" className="size-28 rounded-lg border object-cover" />
                  <label className="flex items-center gap-1.5">
                    <input type="radio" name="cover" value={image} defaultChecked={i === 0} /> Principale
                  </label>
                  <label className="flex items-center gap-1.5 text-rose-700">
                    <input type="checkbox" name="remove" value={image} /> Supprimer
                  </label>
                </li>
              ))}
            </ul>
          )}
          <PhotoInput />
          <p className="adm-muted mt-2 text-xs">JPG, PNG ou WebP. 10 Mo maximum par photo, 20 Mo par enregistrement, 10 photos par produit.</p>
        </Card>
      </div>

      <div className="grid gap-5 xl:sticky xl:top-5">
        <Card title="Prix et stock">
          <div className="grid grid-cols-2 gap-3">
            <label className="adm-field">
              Prix TTC (DA) * (0 : sur devis)
              <input name="price" required inputMode="decimal" defaultValue={dinars(product?.priceCents)} className="adm-input" />
            </label>
            <label className="adm-field">
              Ancien prix (DA)
              <input name="compareAt" inputMode="decimal" defaultValue={dinars(product?.compareAtCents)} className="adm-input" />
            </label>
            <label className="adm-field">
              TVA
              <select name="taxType" defaultValue={product?.taxType ?? "TVA_19"} className="adm-input">
                {TAX_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t === "EXEMPT" ? "Exonéré" : `${t.split("_")[1]} %`}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              Stock
              <input name="stock" type="number" min={0} defaultValue={product?.stock ?? ""} placeholder="sur commande" className="adm-input" />
            </label>
            <label className="adm-field">
              État
              <select name="condition" defaultValue={product?.condition ?? "new"} className="adm-input">
                {CONDITIONS.map((c) => (
                  <option key={c} value={c}>
                    {CONDITION[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="adm-field">
              Garantie (mois)
              <input name="warrantyMonths" type="number" min={0} max={120} defaultValue={product?.warrantyMonths ?? 12} className="adm-input" />
            </label>
          </div>
          <div className="mt-4 grid gap-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="active" defaultChecked={product?.active ?? true} /> Visible sur la boutique
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} /> Mis en avant sur l’accueil
            </label>
          </div>
          <Submit className="adm-btn adm-btn-primary mt-4 w-full">{product ? "Enregistrer" : "Créer le produit"}</Submit>
        </Card>
      </div>
    </form>
  );
}
