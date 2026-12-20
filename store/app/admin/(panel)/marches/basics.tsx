import { asc } from "drizzle-orm";
import { db } from "@/lib/db";
import { MARKET_PROCEDURES, clients, type markets } from "@/lib/db/schema";
import { PROCEDURE } from "@/lib/markets";
import { dinarsInput } from "@/lib/money";

const amountValue = (cents?: number) => (cents ? dinarsInput(cents) : "");

export async function BasicsFields({ market }: { market?: typeof markets.$inferSelect }) {
  const authorities = await db.select({ id: clients.id, name: clients.name }).from(clients).orderBy(asc(clients.name));
  const date = (name: "publishedOn" | "withdrawBy" | "submitBy" | "openingOn", label: string) => (
    <label className="adm-field">
      {label}
      <input type="date" name={name} defaultValue={market?.[name] ?? ""} className="adm-input" />
    </label>
  );
  return (
    <>
      <label className="adm-field sm:col-span-2">
        Objet de l’appel d’offres
        <input name="title" required defaultValue={market?.title} className="adm-input" />
      </label>
      <label className="adm-field">
        Service contractant
        <input name="authority" required defaultValue={market?.authority} className="adm-input" list="authorities" />
        <datalist id="authorities">
          {authorities.map((a) => (
            <option key={a.id} value={a.name} />
          ))}
        </datalist>
      </label>
      <label className="adm-field">
        Fiche client liée
        <select name="clientId" defaultValue={market?.clientId ?? ""} className="adm-input">
          <option value="">—</option>
          {authorities.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </label>
      <label className="adm-field">
        N° de l’avis ou de la consultation
        <input name="reference" defaultValue={market?.reference} className="adm-input" />
      </label>
      <label className="adm-field">
        Lot
        <input name="lot" defaultValue={market?.lot} className="adm-input" />
      </label>
      <label className="adm-field">
        Procédure
        <select name="procedure" defaultValue={market?.procedure ?? "open_tender"} className="adm-input">
          {MARKET_PROCEDURES.map((p) => (
            <option key={p} value={p}>
              {PROCEDURE[p]}
            </option>
          ))}
        </select>
      </label>
      {date("publishedOn", "Publié le")}
      {date("withdrawBy", "Retrait du cahier des charges avant le")}
      {date("submitBy", "Dépôt des offres avant le")}
      <label className="adm-field">
        Heure limite
        <input type="time" name="submitTime" defaultValue={market?.submitTime} className="adm-input" />
      </label>
      {date("openingOn", "Ouverture des plis")}
      <label className="adm-field">
        Durée de préparation des offres (jours)
        <input type="number" name="preparationDays" min={1} max={365} defaultValue={market?.preparationDays ?? 21} className="adm-input" />
      </label>
      <label className="adm-field">
        Montant estimé (DA)
        <input name="estimated" inputMode="decimal" defaultValue={amountValue(market?.estimatedCents)} className="adm-input" />
      </label>
      <label className="adm-field">
        Caution de soumission (DA)
        <input name="guarantee" inputMode="decimal" defaultValue={amountValue(market?.guaranteeCents)} className="adm-input" />
      </label>
    </>
  );
}
