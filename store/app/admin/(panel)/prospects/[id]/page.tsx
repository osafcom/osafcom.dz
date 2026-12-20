import { asc, desc, eq } from "drizzle-orm";
import { Mail, MessageCircle, Paperclip, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { LEAD_STATUSES, documents, leadActivities, leads, projects, users } from "@/lib/db/schema";
import { formatDate, isUuid } from "@/lib/forms";
import { DELIVERY_MODE, DOC_STATUS, LEAD_STATUS, LEAD_TYPE } from "@/lib/labels";
import { displayPhone } from "@/lib/text";
import { wilayas } from "@/lib/wilayas";
import { addActivity, convertToOrder, updateLead } from "../actions";
import { OneLeadStats } from "@/components/admin/stats";
import { dinarsInput } from "@/lib/money";

export const metadata: Metadata = { title: "Prospect" };

export default async function LeadPage({ params, searchParams }: PageProps<"/admin/prospects/[id]">) {
  await requireUser();
  const { id } = await params;
  const [lead] = isUuid(id) ? await db.select().from(leads).where(eq(leads.id, id)) : [];
  if (!lead) notFound();

  const [activities, team, projectList, papers] = await Promise.all([
    db
      .select({ a: leadActivities, by: users.name })
      .from(leadActivities)
      .leftJoin(users, eq(users.id, leadActivities.userId))
      .where(eq(leadActivities.leadId, id))
      .orderBy(desc(leadActivities.createdAt)),
    db.select({ id: users.id, name: users.name }).from(users).where(eq(users.active, true)).orderBy(asc(users.name)),
    db.select({ id: projects.id, name: projects.name }).from(projects).orderBy(asc(projects.name)),
    db.select().from(documents).where(eq(documents.leadId, id)).orderBy(desc(documents.createdAt)),
  ]);
  const request = papers.find((d) => d.kind === "request");
  const quoteHref = request ? `/admin/devis/nouveau?demande=${request.id}` : lead.clientId ? `/admin/devis/nouveau?client=${lead.clientId}` : "/admin/devis/nouveau";
  const digits = lead.phone.replace(/\D/g, "");
  const convertible = lead.items.some((i) => i.productId) && lead.status !== "won" && lead.phone.startsWith("+213");

  return (
    <>
      <PageHeader title={lead.name} subtitle={`${lead.reference} · ${LEAD_TYPE[lead.type]} · ${lead.source} · ${formatDate(lead.createdAt, true)}`}>
        <Link href={quoteHref} className="adm-btn adm-btn-primary">
          Chiffrer un devis
        </Link>
        {lead.clientId && (
          <Link href={`/admin/clients/${lead.clientId}`} className="adm-btn">
            Fiche client
          </Link>
        )}
        <Link href="/admin/prospects" className="adm-btn">
          Retour
        </Link>
        {lead.phone && (
          <a href={`tel:${lead.phone}`} className="adm-btn">
            <Phone className="size-4" />
            {displayPhone(lead.phone)}
          </a>
        )}
        {lead.phone.startsWith("+213") && (
          <a href={`https://wa.me/${digits}`} target="_blank" rel="noopener" className="adm-btn">
            <MessageCircle className="size-4" />
            WhatsApp
          </a>
        )}
        {lead.email && (
          <a href={`mailto:${lead.email}?subject=${encodeURIComponent(`Votre demande ${lead.reference}`)}`} className="adm-btn">
            <Mail className="size-4" />
            E-mail
          </a>
        )}
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OneLeadStats leadId={lead.id} />

      <div className="grid items-start gap-5 xl:grid-cols-[1.3fr_1fr]">
        <div className="grid gap-5">
          <Card title="Demande" action={<Badge tone={LEAD_STATUS[lead.status].tone}>{LEAD_STATUS[lead.status].label}</Badge>}>
            {lead.company && <p className="font-semibold">{lead.company}</p>}
            {lead.email && <p className="adm-muted text-sm">{lead.email}</p>}
            {lead.needs.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {lead.needs.map((n) => (
                  <Badge key={n} tone="purple">
                    {n}
                  </Badge>
                ))}
              </div>
            )}
            {lead.message && <p className="mt-3 whitespace-pre-line rounded-lg bg-paper/70 p-3 text-sm">{lead.message}</p>}
            {lead.attachment && (
              <a href={`/admin/prospects/${lead.id}/piece`} className="adm-btn mt-3">
                <Paperclip className="size-4" />
                {lead.attachmentName || "Cahier des charges"}
              </a>
            )}
            {lead.items.length > 0 && (
              <ul className="mt-3 list-disc ps-5 text-sm">
                {lead.items.map((i) => (
                  <li key={i.productId ?? i.name}>
                    {i.quantity} × {i.name}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {papers.length > 0 && (
            <Card title="Documents">
              <ul className="grid gap-2 text-sm">
                {papers.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-2">
                    <Link href={d.kind === "quote" ? `/admin/devis/${d.id}` : `/admin/documents/${d.id}/pdf`} className="font-mono font-semibold hover:text-accent">
                      {d.number}
                    </Link>
                    <Badge tone={DOC_STATUS[d.status].tone}>{DOC_STATUS[d.status].label}</Badge>
                    <span className="adm-muted">{formatDate(d.createdAt, true)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <Card title="Suivi">
            <form action={addActivity} className="mb-4 flex gap-2">
              <input type="hidden" name="id" value={lead.id} />
              <input name="body" required placeholder="Appel passé, offre envoyée, rendez-vous…" aria-label="Note de suivi" className="adm-input" />
              <Submit className="adm-btn adm-btn-dark">Noter</Submit>
            </form>
            {activities.length === 0 ? (
              <Empty>Aucun échange noté.</Empty>
            ) : (
              <ul className="grid gap-3 text-sm">
                {activities.map(({ a, by }) => (
                  <li key={a.id}>
                    <p className="adm-muted text-xs">
                      {formatDate(a.createdAt, true)}
                      {by && ` · ${by}`}
                    </p>
                    <p className="whitespace-pre-line">{a.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="grid gap-5">
          <Card title="Qualification">
            <form key={lead.updatedAt.getTime()} action={updateLead} className="grid gap-3">
              <input type="hidden" name="id" value={lead.id} />
              <label className="adm-field">
                Étape
                <select name="status" defaultValue={lead.status} className="adm-input">
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {LEAD_STATUS[s].label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                Relancer le
                <input type="date" name="followUpOn" defaultValue={lead.followUpOn ?? ""} className="adm-input" />
              </label>
              <label className="adm-field">
                Valeur estimée (DA)
                <input name="value" inputMode="decimal" defaultValue={dinarsInput(lead.valueCents)} className="adm-input" />
              </label>
              <label className="adm-field">
                Responsable
                <select name="assigneeId" defaultValue={lead.assigneeId ?? ""} className="adm-input">
                  <option value="">Personne</option>
                  {team.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                Projet ou produit
                <select name="projectId" defaultValue={lead.projectId ?? ""} className="adm-input">
                  <option value="">—</option>
                  {projectList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="adm-field">
                Motif si perdu
                <input name="lostReason" defaultValue={lead.lostReason} className="adm-input" />
              </label>
              <Submit>Enregistrer</Submit>
            </form>
          </Card>

          {convertible && (
            <Card title="Créer la commande">
              <p className="adm-muted mb-3 text-sm">Les articles demandés, aux prix actuels de la boutique.</p>
              <form action={convertToOrder} className="grid gap-3">
                <input type="hidden" name="id" value={lead.id} />
                <label className="adm-field">
                  Wilaya
                  <select name="wilaya" required defaultValue="26" className="adm-input">
                    {wilayas.map((w) => (
                      <option key={w.code} value={w.code}>
                        {String(w.code).padStart(2, "0")} {w.fr}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="adm-field">
                  Commune
                  <input name="commune" defaultValue="Médéa" className="adm-input" />
                </label>
                <label className="adm-field">
                  Livraison
                  <select name="deliveryMode" className="adm-input">
                    {(["home", "desk", "pickup"] as const).map((m) => (
                      <option key={m} value={m}>
                        {DELIVERY_MODE[m]}
                      </option>
                    ))}
                  </select>
                </label>
                <Submit className="adm-btn adm-btn-dark">Créer la commande</Submit>
              </form>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
