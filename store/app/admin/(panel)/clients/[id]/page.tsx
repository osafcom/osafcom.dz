import { desc, eq } from "drizzle-orm";
import { FilePlus2, MessageCircle, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { clientHistory, getClient } from "@/lib/clients";
import { DOCUMENT_TITLE } from "@/lib/documents/titles";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { formatDate, isUuid, today } from "@/lib/forms";
import { DOC_STATUS, LEAD_STATUS, ORDER_STATUS, PROJECT_STAGE } from "@/lib/labels";
import { STAGE } from "@/lib/markets";
import { formatDZD } from "@/lib/money";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { updateClient } from "../actions";
import { OneClientStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params, searchParams }: PageProps<"/admin/clients/[id]">) {
  await requireUser();
  const { id } = await params;
  const client = isUuid(id) ? await getClient(id) : null;
  if (!client) notFound();
  const history = await clientHistory(id);
  const tenders = await db.select().from(markets).where(eq(markets.clientId, client.id)).orderBy(desc(markets.createdAt));
  const invoiced = history.documents.filter((d) => d.kind === "invoice" && d.status === "issued").reduce((sum, d) => sum + d.totalCents, 0);

  const field = (name: keyof typeof client, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="adm-field">
      {label}
      <input name={name} defaultValue={String(client[name] ?? "")} className="adm-input" {...props} />
    </label>
  );

  return (
    <>
      <PageHeader title={client.name} subtitle={`${history.orders.length} commande(s) · ${formatDZD(invoiced)} facturés · ${history.warranties.filter((w) => w.endsOn >= today()).length} garantie(s) en cours`}>
        {client.phone && (
          <>
            <a href={`tel:${client.phone}`} className="adm-btn">
              <Phone className="size-4" />
              {displayPhone(client.phone)}
            </a>
            {client.phone.startsWith("+213") && (
              <a href={`https://wa.me/${client.phone.slice(1)}`} target="_blank" rel="noopener" className="adm-btn">
                <MessageCircle className="size-4" />
                WhatsApp
              </a>
            )}
          </>
        )}
        <Link href={`/admin/devis/nouveau?client=${client.id}`} className="adm-btn adm-btn-primary">
          <FilePlus2 className="size-4" />
          Nouveau devis
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OneClientStats clientId={client.id} />

      <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-5">
          {tenders.length > 0 && (
            <Card title="Marchés publics">
              <ul className="divide-y divide-black/5 text-sm">
                {tenders.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link href={`/admin/marches/${m.id}`} className="min-w-0 flex-1 font-semibold hover:text-accent">
                      {m.title}
                    </Link>
                    <Badge>{STAGE[m.stage]}</Badge>
                    <span className="font-semibold">{formatDZD(m.contractCents || m.offerCents)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          <Card title="Commandes">
            {history.orders.length === 0 ? (
              <Empty>Aucune commande.</Empty>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {history.orders.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link href={`/admin/commandes/${o.id}`} className="font-mono font-semibold hover:text-accent">
                      {o.reference}
                    </Link>
                    <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                    <span className="adm-muted flex-1">{formatDate(o.createdAt)}</span>
                    <span className="font-semibold">{formatDZD(o.totalCents)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Documents">
            {history.documents.length === 0 ? (
              <Empty>Aucun document.</Empty>
            ) : (
              <ul className="divide-y divide-black/5 text-sm">
                {history.documents.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link href={d.kind === "quote" ? `/admin/devis/${d.id}` : `/admin/documents/${d.id}/pdf`} className="font-mono font-semibold hover:text-accent">
                      {d.number}
                    </Link>
                    <span className="adm-muted">{DOCUMENT_TITLE[d.kind]}</span>
                    <Badge tone={DOC_STATUS[d.status].tone}>{DOC_STATUS[d.status].label}</Badge>
                    <span className="adm-muted flex-1">{formatDate(d.createdAt)}</span>
                    {d.kind !== "request" && d.kind !== "delivery_note" && <span className="font-semibold">{formatDZD(d.totalCents)}</span>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {history.warranties.length > 0 && (
            <Card title="Garanties" action={<Link href="/admin/garanties" className="text-sm font-semibold text-accent">Suivi</Link>}>
              <ul className="divide-y divide-black/5 text-sm">
                {history.warranties.map((w) => (
                  <li key={w.id} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="flex-1">
                      {w.name}
                      {w.serial && <span className="adm-muted"> · {w.serial}</span>}
                    </span>
                    <Badge tone={w.endsOn >= today() ? "green" : "gray"}>{w.endsOn >= today() ? `jusqu’au ${formatDate(w.endsOn)}` : "terminée"}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {(history.leads.length > 0 || history.projects.length > 0) && (
            <Card title="Demandes et projets">
              <ul className="divide-y divide-black/5 text-sm">
                {history.projects.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link href={`/admin/projets/${p.slug}`} className="font-semibold hover:text-accent">
                      {p.name}
                    </Link>
                    <Badge>{PROJECT_STAGE[p.stage]}</Badge>
                  </li>
                ))}
                {history.leads.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center gap-2 py-2">
                    <Link href={`/admin/prospects/${l.id}`} className="font-mono hover:text-accent">
                      {l.reference}
                    </Link>
                    <span className="adm-muted flex-1 truncate">{l.message}</span>
                    <Badge tone={LEAD_STATUS[l.status].tone}>{LEAD_STATUS[l.status].label}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <Card title="Fiche">
          <form action={updateClient} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="id" value={client.id} />
            <label className="adm-field">
              Type
              <select name="type" defaultValue={client.type} className="adm-input">
                <option value="individual">Particulier</option>
                <option value="company">Entreprise</option>
                <option value="public">Organisme public</option>
              </select>
            </label>
            {field("name", "Nom ou raison sociale", { required: true })}
            {field("contactName", "Personne à contacter")}
            {field("phone", "Téléphone")}
            {field("email", "E-mail", { type: "email" })}
            {field("legalForm", "Forme juridique")}
            {field("activity", "Nature de l’activité")}
            {field("address", "Adresse")}
            {field("commune", "Commune")}
            <label className="adm-field">
              Wilaya
              <select name="wilaya" defaultValue={client.wilaya ?? ""} className="adm-input">
                <option value="">—</option>
                {wilayas.map((w) => (
                  <option key={w.code} value={w.code}>
                    {String(w.code).padStart(2, "0")} · {w.fr}
                  </option>
                ))}
              </select>
            </label>
            {field("rc", "RC")}
            {field("nif", "NIF")}
            {field("nis", "NIS")}
            {field("ai", "Article d’imposition")}
            <label className="adm-field sm:col-span-2">
              Notes internes
              <textarea name="notes" rows={4} defaultValue={client.notes} className="adm-input" />
            </label>
            <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
