import { Submit } from "@/components/admin/buttons";
import { saveTaxSettings } from "@/app/admin/(panel)/declarations/actions";
import type { TaxSettings } from "@/lib/accounting/facts";
import { dinarsInput } from "@/lib/money";

/** The tax choices the statements and returns are computed with; only the owner changes them. */
export function TaxSettingsForm({ tax, owner, year, back }: { tax: TaxSettings; owner: boolean; year?: number; back?: "reglages" }) {
  const labelYear = tax.labelDate ? Number(tax.labelDate.slice(0, 4)) : "";
  const from = tax.exemptFrom ?? labelYear;
  return (
    <form action={saveTaxSettings}>
      <fieldset disabled={!owner} className="grid gap-3 sm:grid-cols-3">
        {year && <input type="hidden" name="year" value={year} />}
        {back && <input type="hidden" name="back" value={back} />}
        <label className="adm-field">
          Label start-up obtenu le
          <input type="date" name="labelDate" defaultValue={tax.labelDate} className="adm-input" />
        </label>
        <label className="adm-field">
          Exonéré d’IBS de l’année
          <input type="number" name="exemptFrom" min={2020} max={2100} defaultValue={from} className="adm-input" />
        </label>
        <label className="adm-field">
          à l’année (avant renouvellement)
          <input type="number" name="exemptTo" min={2020} max={2100} defaultValue={tax.exemptTo ?? (from ? Number(from) + 3 : "")} className="adm-input" />
        </label>
        <div className="grid content-end gap-1 text-sm sm:col-span-3">
          <label className="flex items-center gap-2">
            <input type="checkbox" name="exemption" defaultChecked={tax.exemption} /> Société exonérée (label start-up, attestation des impôts)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" name="renewed" defaultChecked={tax.renewed} /> Label renouvelé : deux années de plus
          </label>
        </div>
        <label className="adm-field">
          Taux d’IBS (art. 150 CIDTA)
          <select name="ibsRate" defaultValue={String(tax.ibsRate)} className="adm-input">
            <option value="0.26">26 % — services et commerce</option>
            <option value="0.19">19 % — production de biens</option>
            <option value="0.23">23 % — bâtiment et tourisme</option>
          </select>
        </label>
        <label className="adm-field">
          Premier mois déclaré ici
          <input type="month" name="startMonth" defaultValue={tax.startMonth} className="adm-input" />
        </label>
        <label className="adm-field">
          Crédit de TVA à cette date (DA)
          <input name="openingCredit" inputMode="decimal" defaultValue={tax.openingVatCreditCents ? dinarsInput(tax.openingVatCreditCents) : ""} className="adm-input" />
        </label>
        <div className="sm:col-span-3">
          <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
        </div>
      </fieldset>
    </form>
  );
}
