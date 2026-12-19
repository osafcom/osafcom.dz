import { desc } from "drizzle-orm";
import { Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { ACCOUNTS, accountName } from "@/lib/accounting/chart";
import { loadJournal } from "@/lib/accounting/load";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { journalEntries } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { formatDZD } from "@/lib/money";
import { addEntry, deleteEntry } from "./actions";

export const metadata: Metadata = { title: "Écritures" };

const SOURCE: Record<string, string> = { sale: "Vente", receipt: "Encaissement", purchase: "Achat", payment: "Paiement", cash: "Trésorerie", depreciation: "Amortissement", tax: "Impôts", manual: "Saisie" };

export default async function Journal({ searchParams }: PageProps<"/admin/ecritures">) {
  const user = await requireUser();
  const { facts, entries, years } = await loadJournal();
  const year = Number((await searchParams).annee) || Number(facts.today.slice(0, 4));
  const shown = entries.filter((e) => e.date.startsWith(String(year)));
  const manual = await db.select().from(journalEntries).orderBy(desc(journalEntries.date));
  return (
    <>
      <PageHeader title="Écritures" subtitle="Tirées automatiquement des factures, achats et paiements ; ajoutez l’ouverture et les régularisations.">
        {years.map((y) => (
          <Link key={y} href={`/admin/ecritures?annee=${y}`} className={`adm-btn ${y === year ? "adm-btn-dark" : ""}`}>
            {y}
          </Link>
        ))}
        <a href={`/admin/ecritures/export?annee=${year}`} className="adm-btn">
          CSV
        </a>
      </PageHeader>
      <Flash searchParams={searchParams} />

      <Card title="Nouvelle écriture (bilan d’ouverture ou régularisation)" className="mb-5">
        <p className="adm-muted mb-3 text-sm">Pour l’ouverture : reprenez votre dernier bilan, actif au débit, passif au crédit (ex. banque 512 au débit, capital 101 au crédit), daté du 1er janvier.</p>
        <form action={addEntry} className="grid gap-2">
          <div className="grid gap-3 sm:grid-cols-[auto_1fr_auto]">
            <label className="adm-field">
              Date
              <input type="date" name="date" defaultValue={`${year}-01-01`} className="adm-input" />
            </label>
            <label className="adm-field">
              Libellé
              <input name="label" className="adm-input" placeholder="Bilan d’ouverture" />
            </label>
            <label className="flex items-end gap-2 pb-2 text-sm">
              <input type="checkbox" name="opening" /> Bilan d’ouverture
            </label>
          </div>
          {Array.from({ length: 8 }, (_, i) => (
            <div key={i} className="grid grid-cols-[1fr_7rem_7rem] gap-2">
              <select name={`account${i}`} className="adm-input" aria-label={`Compte ${i + 1}`} defaultValue="">
                <option value="">— compte —</option>
                {Object.entries(ACCOUNTS).map(([code, name]) => (
                  <option key={code} value={code}>
                    {code} · {name}
                  </option>
                ))}
              </select>
              <input name={`debit${i}`} inputMode="decimal" placeholder="Débit" className="adm-input" aria-label={`Débit ${i + 1}`} />
              <input name={`credit${i}`} inputMode="decimal" placeholder="Crédit" className="adm-input" aria-label={`Crédit ${i + 1}`} />
            </div>
          ))}
          <div>
            <Submit className="adm-btn adm-btn-primary">Ajouter l’écriture</Submit>
          </div>
        </form>
        {manual.length > 0 && (
          <ul className="mt-4 divide-y divide-black/5 border-t border-black/10 text-sm">
            {manual.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-3 py-2">
                <span>
                  {formatDate(m.date)} · {m.label} {m.opening && <strong>(ouverture)</strong>} · {formatDZD(m.lines.reduce((s, l) => s + l.debitCents, 0))}
                </span>
                {user.role === "owner" && (
                  <form action={deleteEntry}>
                    <input type="hidden" name="id" value={m.id} />
                    <Submit className="adm-btn adm-btn-danger !py-1" confirm="Supprimer cette écriture ?">
                      <Trash2 className="size-3.5" />
                    </Submit>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Journal ${year} — ${shown.length} écriture(s)`}>
        {shown.length === 0 ? (
          <Empty>Aucune écriture.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Libellé</th>
                  <th>Compte</th>
                  <th className="!text-end">Débit</th>
                  <th className="!text-end">Crédit</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((e, i) =>
                  e.lines.map((l, j) => (
                    <tr key={`${i}-${j}`}>
                      <td className="whitespace-nowrap">{j === 0 ? formatDate(e.date) : ""}</td>
                      <td>{j === 0 ? `${SOURCE[e.source]} · ${e.label}` : ""}</td>
                      <td title={accountName(l.account)}>
                        {l.account} <span className="adm-muted text-xs">{accountName(l.account)}</span>
                      </td>
                      <td className="whitespace-nowrap text-end">{l.debit ? formatDZD(l.debit) : ""}</td>
                      <td className="whitespace-nowrap text-end">{l.credit ? formatDZD(l.credit) : ""}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
