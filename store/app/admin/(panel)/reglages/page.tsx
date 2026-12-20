import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Notifications } from "@/components/admin/notifications";
import { mailConfigured, mailFrom, supportEmail } from "@/lib/mail";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { erpConfig } from "@/lib/erp";
import { publicPushKey } from "@/lib/push";
import { imageUrl } from "@/lib/product";
import { getSettings, type StoreSettings } from "@/lib/settings";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { importFromErp, saveDeliveryFees, saveDocumentSettings, saveStoreInfo, testErpConnection, testEmail } from "./actions";
import { DocumentStats } from "@/components/admin/stats";
import { TaxSettingsForm } from "@/components/admin/tax-settings";
import { getTax } from "@/lib/accounting/load";
import { dinarsInput } from "@/lib/money";

export const metadata: Metadata = { title: "Réglages" };

const FIELDS: [keyof StoreSettings & string, string][] = [
  ["storeName", "Nom de la boutique"],
  ["email", "E-mail affiché"],
  ["addressFr", "Adresse (français)"],
  ["addressAr", "Adresse (arabe)"],
  ["legalName", "Raison sociale"],
  ["fax", "Fax"],
  ["bp", "BP"],
  ["website", "Site web"],
  ["startupLabel", "Label Startup"],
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
  const [store, tax] = await Promise.all([getSettings(), getTax()]);
  const owner = user.role === "owner";
  const erp = erpConfig();
  const detail = String((await searchParams).detail ?? "").slice(0, 200);
  const dinars = dinarsInput;

  return (
    <>
      <PageHeader title="Réglages" subtitle={owner ? "Informations affichées sur la boutique et les factures." : "Lecture seule : seul un propriétaire peut modifier."} />
      <Flash searchParams={searchParams} />
      <DocumentStats />

      <Card title="E-mail" className="mb-5">
        {mailConfigured() ? (
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <p className="min-w-0 flex-1">
              Envoi actif depuis <strong>{mailFrom()}</strong>. Les réponses arrivent à <strong>{supportEmail()}</strong>.
            </p>
            {owner && (
              <form action={testEmail}>
                <Submit className="adm-btn">Envoyer un test à {supportEmail()}</Submit>
              </form>
            )}
          </div>
        ) : (
          <p className="adm-muted text-sm">L’envoi d’e-mails n’est pas configuré sur ce serveur (RESEND_API_KEY).</p>
        )}
      </Card>

      <Card title="Notifications" className="mb-5">
        <Notifications publicKey={await publicPushKey()} />
      </Card>

      <Card title="Devis, bons et factures" className="mb-5">
        <form action={saveDocumentSettings}>
          <fieldset disabled={!owner} className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["legalForm", "Forme juridique (SPAS, SARL, EURL…)"],
                ["capital", "Capital social"],
                ["activity", "Activité"],
              ] as const
            ).map(([name, label]) => (
              <label key={name} className="adm-field">
                {label}
                <input name={name} defaultValue={store[name]} className="adm-input" />
              </label>
            ))}
            <label className="adm-field">
              Validité d’un devis (jours)
              <input name="quoteValidityDays" type="number" min={1} max={365} defaultValue={store.quoteValidityDays} className="adm-input" />
            </label>
            {(
              [
                ["paymentTerms", "Conditions de paiement"],
                ["deliveryTerms", "Délais de livraison"],
                ["documentNote", "Mention ajoutée à chaque document"],
              ] as const
            ).map(([name, label]) => (
              <label key={name} className="adm-field sm:col-span-2">
                {label}
                <textarea name={name} rows={2} defaultValue={store[name]} className="adm-input" />
              </label>
            ))}
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="vatExempt" defaultChecked={store.vatExempt} className="mt-1" />
              <span>Régime IFU : ne pas appliquer la TVA (la mention « TVA non applicable » est imprimée).</span>
            </label>
            <label className="flex items-start gap-2 text-sm sm:col-span-2">
              <input type="checkbox" name="stampOnCash" defaultChecked={store.stampOnCash} className="mt-1" />
              <span>Ajouter le droit de timbre aux factures payées en espèces (1 %, 1,5 % ou 2 % selon le montant). Faites confirmer par votre comptable.</span>
            </label>
            <div className="sm:col-span-2">
              <p className="mb-1 text-sm font-semibold">Cachet et signature (image), imprimé sur les documents</p>
              {store.sealImage && (
                <div className="mb-2 flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={imageUrl(store.sealImage)} alt="Cachet actuel" className="h-20 rounded border bg-white object-contain" />
                  <label className="flex items-center gap-2 text-sm text-rose-700">
                    <input type="checkbox" name="removeSeal" /> Retirer
                  </label>
                </div>
              )}
              <input type="file" name="seal" accept="image/png,image/jpeg,image/webp" className="text-sm" />
            </div>
            {owner && <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer</Submit>}
          </fieldset>
        </form>
      </Card>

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

      <Card title="Fiscalité et label start-up" className="mb-5">
        <TaxSettingsForm tax={tax} owner={user.role === "owner"} back="reglages" />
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
