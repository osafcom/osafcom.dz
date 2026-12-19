import { Submit } from "@/components/admin/buttons";
import type { suppliers } from "@/lib/db/schema";
import { saveSupplier } from "../achats/actions";

const FIELDS = [
  ["name", "Nom ou raison sociale"],
  ["phone", "Téléphone"],
  ["email", "E-mail"],
  ["address", "Adresse"],
  ["rc", "RC"],
  ["nif", "NIF"],
  ["nis", "NIS"],
  ["ai", "Article d’imposition"],
  ["rib", "RIB"],
  ["notes", "Notes"],
] as const;

export function SupplierForm({ supplier }: { supplier?: typeof suppliers.$inferSelect }) {
  return (
    <form action={saveSupplier} className="grid gap-3 sm:grid-cols-2">
      {supplier && <input type="hidden" name="id" value={supplier.id} />}
      {FIELDS.map(([name, label]) => (
        <label key={name} className="adm-field">
          {label}
          <input name={name} required={name === "name"} defaultValue={supplier?.[name]} className="adm-input" />
        </label>
      ))}
      <div className="sm:col-span-2">
        <Submit className="adm-btn adm-btn-primary">Enregistrer</Submit>
      </div>
    </form>
  );
}
