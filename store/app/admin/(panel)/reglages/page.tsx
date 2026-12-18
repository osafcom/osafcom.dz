import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { erpConfig } from "@/lib/erp";
import { getSettings, type StoreSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { importFromErp, saveDeliveryFees, saveStoreInfo, testErpConnection } from "./actions";

export const metadata: Metadata = { title: "Réglages" };

const FIELDS: [keyof StoreSettings & string, string][] = [
  ["storeName", "Nom de la boutique"],
  ["email", "E-mail affiché"],
  ["addressFr", "Adresse (français)"],
  ["addressAr", "Adresse (arabe)"],
  ["legalName", "Raison sociale"],
  ["rc", "Registre de commerce (RC)"],
  ["nif", "NIF"],
  ["nis", "NIS"],
  ["ai", "Article d’imposition (AI)"],
  ["bankName", "Banque"],
  ["rib", "RIB"],
  ["ccp", "CCP et clé"],
  ["accountHolder", "Titulaire du compte"],
];

export default async function SettingsPage({ searchParams }: PageProps<"/admin/reglages">) {
  const user = await requireUser();
  const store = await getSettings();
  const owner = user.role === "owner";
  const erp = erpConfig();
  const detail = String((await searchParams).detail ?? "").slice(0, 200);
  const dinars = (cents: number | null | undefined) => (cents == null ? "" : cents / 100);

  return (
    <>
      <PageHeader title="Réglages" subtitle={owner ? "Informations affichées sur la boutique et les factures." : "Lecture seule : seul un propriétaire peut modifier."} />
      <Flash searchParams={searchParams} />

      <Card title="SYS Capital (ERP)" className="mb-5">
        {erp ? (
          <>
            <p className="text-sm">
              Relié à <code>{erp.url}</code> avec le compte <code>{erp.user}</code>. Les commandes confirmées y sont créées automatiquement.
            </p>
            {detail && <p className="mt-2 rounded-lg bg-rose-50 p-2.5 text-sm text-rose-900">{detail}</p>}
            {owner && (
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={testErpConnection}>
                  <Submit className="adm-btn">Tester la connexion</Submit>
                </form>
                <form action={importFromErp}>
                  <Submit className="adm-btn adm-btn-dark" confirm="Importer le catalogue de l’ERP ? Les nouveaux produits arrivent masqués ; les produits déjà liés prennent le prix et le stock de l’ERP.">
                    Importer les produits de l’ERP
                  </Submit>
                </form>
              </div>
            )}
          </>
        ) : (
          <p className="adm-muted text-sm">
            Non relié. Créez dans SYS Capital un compte réservé à la boutique, puis renseignez <code>ERP_API_URL</code>, <code>ERP_USER</code>, <code>ERP_PASSWORD</code> et <code>ERP_BUSINESS_ID</code> sur le serveur.
          </p>
        )}
      </Card>

      <Card title="Boutique, mentions légales et paiement">
        <form action={saveStoreInfo}>
          <fieldset disabled={!owner} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="adm-field">
              Téléphone
              <input name="phone" required defaultValue={displayPhone(store.phone)} className="adm-input" />
            </label>
            <label className="adm-field">
              WhatsApp
              <input name="whatsapp" required defaultValue={displayPhone(store.whatsapp)} className="adm-input" />
            </label>
            {FIELDS.map(([name, label]) => (
              <label key={name} className="adm-field">
                {label}
                <input name={name} defaultValue={String(store[name] ?? "")} className="adm-input" />
              </label>
            ))}
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="pickupEnabled" defaultChecked={store.pickupEnabled} />
              Proposer le retrait à Médéa
            </label>
            {owner && <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer</Submit>}
          </fieldset>
        </form>
      </Card>

      <Card title="Frais de livraison (DA)" className="mt-5">
        <p className="adm-muted mb-3 text-sm">Une case vide affiche « confirmée par téléphone » au client. Les valeurs par défaut s’appliquent aux wilayas sans tarif propre.</p>
        <form action={saveDeliveryFees}>
          <fieldset disabled={!owner} className="grid gap-4">
            <div className="grid max-w-md grid-cols-2 gap-3">
              <label className="adm-field">
                Par défaut, à domicile
                <input name="default-home" inputMode="decimal" defaultValue={dinars(store.defaultFee.home)} className="adm-input" />
              </label>
              <label className="adm-field">
                Par défaut, point relais
                <input name="default-desk" inputMode="decimal" defaultValue={dinars(store.defaultFee.desk)} className="adm-input" />
              </label>
            </div>
            <details>
              <summary className="text-sm font-semibold">Tarifs par wilaya ({Object.keys(store.wilayaFees).length} renseignées)</summary>
              <div className="mt-3 grid gap-x-6 gap-y-1.5 sm:grid-cols-2 xl:grid-cols-3">
                {wilayas.map((w) => (
                  <div key={w.code} className="grid grid-cols-[1fr_5.5rem_5.5rem] items-center gap-2 text-sm">
                    <span>
                      {String(w.code).padStart(2, "0")} {w.fr}
                    </span>
                    <input name={`home-${w.code}`} inputMode="decimal" placeholder="domicile" aria-label={`Domicile, ${w.fr}`} defaultValue={dinars(store.wilayaFees[w.code]?.home)} className="adm-input !py-1" />
                    <input name={`desk-${w.code}`} inputMode="decimal" placeholder="relais" aria-label={`Point relais, ${w.fr}`} defaultValue={dinars(store.wilayaFees[w.code]?.desk)} className="adm-input !py-1" />
                  </div>
                ))}
              </div>
            </details>
            {owner && <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer les tarifs</Submit>}
          </fieldset>
        </form>
      </Card>
    </>
  );
}
