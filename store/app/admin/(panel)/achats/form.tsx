import { asc, desc } from "drizzle-orm";
import { Submit } from "@/components/admin/buttons";
import { Card } from "@/components/admin/ui";
import { ACCOUNTS, PURCHASE_ACCOUNTS } from "@/lib/accounting/chart";
import { db } from "@/lib/db";
import { markets, PROOF_KINDS, suppliers, TX_METHODS, type purchases } from "@/lib/db/schema";
import { today } from "@/lib/forms";
import { PROOF, TX_METHOD } from "@/lib/labels";
import { savePurchase } from "./actions";
import { dinarsInput } from "@/lib/money";

const amountValue = (cents?: number) => (cents ? dinarsInput(cents) : "");

export async function PurchaseForm({ purchase, marketId }: { purchase?: typeof purchases.$inferSelect; marketId?: string }) {
  const [supplierList, marketList] = await Promise.all([
    db.select({ id: suppliers.id, name: suppliers.name }).from(suppliers).orderBy(asc(suppliers.name)),
    db.select({ id: markets.id, title: markets.title }).from(markets).orderBy(desc(markets.createdAt)).limit(100),
  ]);
  const rate = purchase && purchase.htCents ? Math.round((purchase.vatCents / purchase.htCents) * 100) / 100 : 0.19;
  return (
    <Card title={purchase ? "Modifier la facture" : "Facture du fournisseur ou dépense"}>
      <form action={savePurchase} className="grid gap-3 sm:grid-cols-2">
        {purchase && <input type="hidden" name="id" value={purchase.id} />}
        <label className="adm-field">
          Fournisseur
          <select name="supplierId" defaultValue={purchase?.supplierId ?? ""} className="adm-input">
            <option value="">— nouveau, ou sans fournisseur —</option>
            {supplierList.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-field">
          Nouveau fournisseur
          <input name="newSupplier" className="adm-input" placeholder="Seulement s’il n’est pas dans la liste" />
        </label>
        <label className="adm-field">
          N° de facture
          <input name="number" defaultValue={purchase?.number} className="adm-input" />
        </label>
        <label className="adm-field">
          Date de la facture
          <input type="date" name="date" required defaultValue={purchase?.date ?? today()} className="adm-input" />
        </label>
        <label className="adm-field sm:col-span-2">
          Désignation
          <input name="label" required defaultValue={purchase?.label} className="adm-input" placeholder="Ex. 3 ordinateurs portables pour une commande" />
        </label>
        <label className="adm-field sm:col-span-2">
          Compte (SCF)
          <select name="account" defaultValue={purchase?.account ?? "607"} className="adm-input">
            {PURCHASE_ACCOUNTS.map((code) => (
              <option key={code} value={code}>
                {code} · {ACCOUNTS[code]}
              </option>
            ))}
          </select>
        </label>
        <label className="adm-field sm:col-span-2">
          Justificatif
          <select name="proof" defaultValue={purchase?.proof ?? "invoice"} className="adm-input">
            {PROOF_KINDS.map((k) => (
              <option key={k} value={k}>
                {PROOF[k]}
              </option>
            ))}
          </select>
          <span className="adm-muted text-xs font-normal">Seule la facture ouvre droit à la TVA ; sans facture ni acte de vente, la dépense est réintégrée au résultat fiscal.</span>
        </label>
        <label className="adm-field">
          Montant HT (DA)
          <input name="ht" inputMode="decimal" required defaultValue={amountValue(purchase?.htCents)} className="adm-input" />
        </label>
        <label className="adm-field">
          Taux de TVA
          <select name="rate" defaultValue={String(rate)} className="adm-input">
            <option value="0.19">19 %</option>
            <option value="0.09">9 %</option>
            <option value="0">Sans TVA</option>
          </select>
        </label>
        <label className="adm-field">
          TVA (DA), si différente du calcul
          <input name="vat" inputMode="decimal" defaultValue={purchase ? amountValue(purchase.vatCents) : ""} className="adm-input" />
        </label>
        <label className="adm-field">
          Droit de timbre (DA)
          <input name="stamp" inputMode="decimal" defaultValue={amountValue(purchase?.stampCents)} className="adm-input" />
        </label>
        <label className="adm-field">
          Durée d’amortissement (ans), pour les comptes 2xx
          <input type="number" name="assetYears" min={1} max={50} defaultValue={purchase?.assetYears || 4} className="adm-input" />
        </label>
        <label className="adm-field">
          Marché concerné
          <select name="marketId" defaultValue={purchase?.marketId ?? marketId ?? ""} className="adm-input">
            <option value="">—</option>
            {marketList.map((m) => (
              <option key={m.id} value={m.id}>
                {m.title.slice(0, 80)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" name="deductible" defaultChecked={purchase?.deductible ?? true} />
          TVA déductible (facture conforme ; les règlements en espèces au-delà de 1 000 000 DA la perdent automatiquement)
        </label>
        {!purchase && (
          <div className="flex flex-wrap items-center gap-3 text-sm sm:col-span-2">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="paid" /> Déjà payée, par
            </label>
            <select name="method" defaultValue="bank" className="adm-input !w-auto" aria-label="Mode de paiement">
              {TX_METHODS.map((m) => (
                <option key={m} value={m}>
                  {TX_METHOD[m]}
                </option>
              ))}
            </select>
          </div>
        )}
        <label className="adm-field sm:col-span-2">
          Facture scannée (PDF, 8 Mo max)
          <input type="file" name="attachment" accept="application/pdf" className="adm-input" />
        </label>
        <label className="adm-field sm:col-span-2">
          Notes
          <textarea name="notes" rows={2} defaultValue={purchase?.notes} className="adm-input" />
        </label>
        <div className="sm:col-span-2">
          <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
        </div>
      </form>
    </Card>
  );
}
