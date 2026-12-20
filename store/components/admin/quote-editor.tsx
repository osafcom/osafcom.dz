"use client";

import { Plus, Search, Trash2, UserPlus, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { findClientsAction, findProductsAction, saveQuoteAction } from "@/app/admin/(panel)/devis/actions";
import { computeTotals } from "@/lib/documents/totals";
import { formatDZD, htFromTtc, parseDZD, type TaxType, dinarsInput } from "@/lib/money";
import { QuantityInput } from "@/components/quantity-input";
import { Submit } from "./buttons";

export type EditorClient = { id: string; name: string; contactName: string; phone: string };
export type EditorLine = { key: string; productId?: string; name: string; description: string; quantity: number; unit: string; price: string; taxRate: 0 | 0.09 | 0.19; warrantyMonths: number };
export type EditorState = {
  quoteId?: string;
  requestId?: string;
  client: EditorClient | null;
  lines: EditorLine[];
  discountPercent: number;
  validityDays: number;
  paymentTerms: string;
  deliveryTerms: string;
  notes: string;
};

const newKey = () => Math.random().toString(36).slice(2);
const blank = (vatExempt: boolean): EditorLine => ({ key: newKey(), name: "", description: "", quantity: 1, unit: "unité", price: "", taxRate: vatExempt ? 0 : 0.19, warrantyMonths: 0 });

/** Keeps the search box results in step with what is typed. */
function useSearch<T>(search: (q: string) => Promise<T[]>) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<T[] | null>(null);
  const latest = useRef(0);
  useEffect(() => {
    const id = ++latest.current;
    if (query.trim().length < 2) return setResults(null);
    const timer = setTimeout(async () => {
      const found = await search(query);
      if (id === latest.current) setResults(found);
    }, 250);
    return () => clearTimeout(timer);
  }, [query, search]);
  return { query, setQuery, results };
}

export function QuoteEditor({ initial, vatExempt }: { initial: EditorState; vatExempt: boolean }) {
  const [client, setClient] = useState(initial.client);
  const [newClient, setNewClient] = useState<{ name: string; company: string; phone: string; email: string } | null>(null);
  const [lines, setLines] = useState<EditorLine[]>(initial.lines.length ? initial.lines : [blank(vatExempt)]);
  const [discount, setDiscount] = useState(String(initial.discountPercent || ""));
  const [fields, setFields] = useState({ validityDays: String(initial.validityDays), paymentTerms: initial.paymentTerms, deliveryTerms: initial.deliveryTerms, notes: initial.notes });
  const clientSearch = useSearch(findClientsAction);
  const productSearch = useSearch(findProductsAction);

  const change = (key: string, patch: Partial<EditorLine>) => setLines((list) => list.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const parsed = lines
    .filter((l) => l.name.trim())
    .map((l) => ({
      productId: l.productId,
      name: l.name,
      description: l.description || undefined,
      quantity: l.quantity,
      unit: l.unit || "unité",
      unitHtCents: parseDZD(l.price) ?? 0,
      taxRate: vatExempt ? (0 as const) : l.taxRate,
      warrantyMonths: l.warrantyMonths || undefined,
    }));
  const discountPercent = Math.min(100, Math.max(0, Number(discount.replace(",", ".")) || 0));
  const totals = computeTotals(parsed, { discountPercent, vatExempt });
  const payload = JSON.stringify({
    clientId: client?.id,
    newClient: client ? undefined : newClient,
    requestId: initial.requestId,
    lines: parsed,
    discountPercent,
    validityDays: Number(fields.validityDays) || 30,
    paymentTerms: fields.paymentTerms,
    deliveryTerms: fields.deliveryTerms,
    notes: fields.notes,
  });
  const ready = (client || newClient?.name.trim() || newClient?.company.trim()) && parsed.length > 0;

  return (
    <form action={saveQuoteAction} className="grid gap-5">
      {initial.quoteId && <input type="hidden" name="quoteId" value={initial.quoteId} />}
      <input type="hidden" name="payload" value={payload} />

      <section className="adm-card p-4 sm:p-5">
        <h2 className="adm-h2 mb-3">Client</h2>
        {client ? (
          <p className="flex items-center justify-between gap-3">
            <span>
              <strong>{client.name}</strong>
              <span className="adm-muted"> {[client.contactName, client.phone].filter(Boolean).join(" · ")}</span>
            </span>
            <button type="button" className="adm-btn" onClick={() => setClient(null)}>
              <X className="size-4" />
              Changer
            </button>
          </p>
        ) : newClient ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["company", "Entreprise (vide pour un particulier)"],
                ["name", "Nom de la personne"],
                ["phone", "Téléphone"],
                ["email", "E-mail"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="adm-field">
                {label}
                <input value={newClient[key]} onChange={(e) => setNewClient({ ...newClient, [key]: e.target.value })} className="adm-input" />
              </label>
            ))}
            <button type="button" className="adm-btn justify-self-start" onClick={() => setNewClient(null)}>
              Chercher un client existant
            </button>
          </div>
        ) : (
          <div className="grid gap-2">
            <label className="relative block">
              <Search className="adm-muted pointer-events-none absolute start-3 top-3 size-4" />
              <input value={clientSearch.query} onChange={(e) => clientSearch.setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Nom, entreprise ou téléphone…" className="adm-input !ps-9" />
            </label>
            {clientSearch.results?.map((c) => (
              <button key={c.id} type="button" className="rounded-lg border border-black/10 px-3 py-2 text-start text-sm hover:border-accent" onClick={() => setClient(c)}>
                <strong>{c.name}</strong> <span className="adm-muted">{[c.contactName, c.phone].filter(Boolean).join(" · ")}</span>
              </button>
            ))}
            <button type="button" className="adm-btn justify-self-start" onClick={() => setNewClient({ name: "", company: "", phone: "", email: "" })}>
              <UserPlus className="size-4" />
              Nouveau client
            </button>
          </div>
        )}
      </section>

      <section className="adm-card p-4 sm:p-5">
        <h2 className="adm-h2 mb-3">Lignes</h2>
        <ul className="grid gap-4">
          {lines.map((line, index) => (
            <li key={line.key} className="grid gap-2 rounded-xl border border-black/10 p-3 sm:grid-cols-12">
              <label className="adm-field sm:col-span-12">
                Désignation
                <input value={line.name} onChange={(e) => change(line.key, { name: e.target.value })} className="adm-input" placeholder={`Ligne ${index + 1}`} />
              </label>
              <label className="adm-field sm:col-span-2">
                Quantité
                <QuantityInput value={line.quantity} onChange={(quantity) => change(line.key, { quantity })} max={99999} className="adm-input" />
              </label>
              <label className="adm-field sm:col-span-2">
                Unité
                <input value={line.unit} onChange={(e) => change(line.key, { unit: e.target.value })} className="adm-input" />
              </label>
              <label className="adm-field sm:col-span-3">
                Prix unitaire HT (DA)
                <input inputMode="decimal" value={line.price} onChange={(e) => change(line.key, { price: e.target.value })} className="adm-input" />
              </label>
              <label className="adm-field sm:col-span-2">
                TVA
                <select value={String(line.taxRate)} disabled={vatExempt} onChange={(e) => change(line.key, { taxRate: Number(e.target.value) as EditorLine["taxRate"] })} className="adm-input">
                  <option value="0.19">19 %</option>
                  <option value="0.09">9 %</option>
                  <option value="0">Exonéré</option>
                </select>
              </label>
              <label className="adm-field sm:col-span-2">
                Garantie (mois)
                <input type="number" min={0} max={120} value={line.warrantyMonths} onChange={(e) => change(line.key, { warrantyMonths: Math.max(0, Number(e.target.value) || 0) })} className="adm-input" />
              </label>
              <div className="flex items-end justify-end sm:col-span-1">
                <button type="button" aria-label="Retirer la ligne" className="adm-btn adm-btn-danger" onClick={() => setLines((list) => list.filter((l) => l.key !== line.key))}>
                  <Trash2 className="size-4" />
                </button>
              </div>
              <label className="adm-field sm:col-span-12">
                Précision (facultatif)
                <input value={line.description} onChange={(e) => change(line.key, { description: e.target.value })} className="adm-input" />
              </label>
            </li>
          ))}
        </ul>
        <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
          <label className="relative block">
            <Search className="adm-muted pointer-events-none absolute start-3 top-3 size-4" />
            <input value={productSearch.query} onChange={(e) => productSearch.setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} placeholder="Ajouter un produit ou un service du catalogue…" className="adm-input !ps-9" />
          </label>
          <button type="button" className="adm-btn" onClick={() => setLines((list) => [...list, blank(vatExempt)])}>
            <Plus className="size-4" />
            Ligne libre
          </button>
        </div>
        {productSearch.results && (
          <ul className="mt-2 grid gap-1">
            {productSearch.results.length === 0 && <li className="adm-muted text-sm">Rien dans le catalogue.</li>}
            {productSearch.results.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className="flex w-full justify-between gap-3 rounded-lg border border-black/10 px-3 py-2 text-start text-sm hover:border-accent"
                  onClick={() => {
                    const rate = vatExempt ? 0 : p.taxType === "TVA_9" ? 0.09 : p.taxType === "EXEMPT" ? 0 : 0.19;
                    const ht = p.priceCents ? (vatExempt ? p.priceCents : htFromTtc(p.priceCents, p.taxType as TaxType)) : 0;
                    // Picking it again adds one more, instead of a second line.
                    setLines((list) => (list.some((l) => l.productId === p.id) ? list.map((l) => (l.productId === p.id ? { ...l, quantity: l.quantity + 1 } : l)) : [
                      ...list.filter((l) => l.name.trim()),
                      { key: newKey(), productId: p.id, name: p.name, description: "", quantity: 1, unit: p.unit, price: ht ? dinarsInput(ht) : "", taxRate: rate, warrantyMonths: p.warrantyMonths },
                    ]));
                    productSearch.setQuery("");
                  }}
                >
                  <span>{p.name}</span>
                  <span className="adm-muted whitespace-nowrap">
                    {p.priceCents ? formatDZD(p.priceCents) : "sur devis"}
                    {p.stock !== null && ` · stock ${p.stock}`}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="adm-card grid gap-3 p-4 sm:grid-cols-2 sm:p-5">
        <label className="adm-field">
          Remise (%)
          <input inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} className="adm-input" />
        </label>
        <label className="adm-field">
          Validité (jours)
          <input type="number" min={1} max={365} value={fields.validityDays} onChange={(e) => setFields({ ...fields, validityDays: e.target.value })} className="adm-input" />
        </label>
        {(
          [
            ["paymentTerms", "Conditions de paiement"],
            ["deliveryTerms", "Livraison"],
          ] as const
        ).map(([key, label]) => (
          <label key={key} className="adm-field">
            {label}
            <textarea rows={2} value={fields[key]} onChange={(e) => setFields({ ...fields, [key]: e.target.value })} className="adm-input" />
          </label>
        ))}
        <label className="adm-field sm:col-span-2">
          Observations
          <textarea rows={2} value={fields.notes} onChange={(e) => setFields({ ...fields, notes: e.target.value })} className="adm-input" />
        </label>
      </section>

      <section className="adm-card flex flex-wrap items-end justify-between gap-4 p-4 sm:p-5">
        <dl className="grid grid-cols-[auto_auto] gap-x-8 gap-y-1 text-sm">
          <dt className="adm-muted">Total HT</dt>
          <dd className="text-end">{formatDZD(totals.htCents)}</dd>
          <dt className="adm-muted">TVA</dt>
          <dd className="text-end">{formatDZD(totals.taxCents)}</dd>
          <dt className="font-bold">Total TTC</dt>
          <dd className="text-end text-lg font-extrabold">{formatDZD(totals.ttcCents)}</dd>
        </dl>
        <div className="flex flex-wrap gap-2">
          <Submit name="then" value="draft" className="adm-btn" disabled={!ready}>
            Enregistrer le brouillon
          </Submit>
          <Submit name="then" value="send" className="adm-btn adm-btn-primary" disabled={!ready} confirm="Émettre ce devis ? Il sera daté, signé et ne pourra plus être modifié.">
            Émettre le devis
          </Submit>
        </div>
      </section>
    </form>
  );
}
