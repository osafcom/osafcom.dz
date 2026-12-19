import { and, asc, desc, eq, ilike, or, sql } from "drizzle-orm";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { leads, projects } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { LEAD_STATUS, LEAD_TYPE } from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { addLead } from "./actions";
import { LeadStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Prospects" };

const PIPELINE = ["new", "contacted", "qualified", "proposal"] as const;

export default async function Leads({ searchParams }: PageProps<"/admin/prospects">) {
  await requireUser();
  const q = String((await searchParams).q ?? "").trim().slice(0, 60);
  const like = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const match = q ? or(ilike(leads.name, like), ilike(leads.company, like), ilike(leads.phone, like), ilike(leads.email, like), ilike(leads.reference, like)) : undefined;
  const [open, closed, projectList] = await Promise.all([
    db
      .select()
      .from(leads)
      .where(and(sql`${leads.status} in ('new', 'contacted', 'qualified', 'proposal')`, match))
      .orderBy(asc(leads.followUpOn), desc(leads.createdAt))
      .limit(300),
    db
      .select()
      .from(leads)
      .where(and(sql`${leads.status} in ('won', 'lost')`, match))
      .orderBy(desc(leads.updatedAt))
      .limit(30),
    db.select({ id: projects.id, name: projects.name }).from(projects).where(eq(projects.kind, "product")).orderBy(asc(projects.name)),
  ]);
  const day = today();
  const value = (list: typeof open) => list.reduce((sum, l) => sum + (l.valueCents ?? 0), 0);

  return (
    <>
      <PageHeader title="Prospects" subtitle={`${open.length} en cours · ${formatDZD(value(open))} estimés`}>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="Nom, société, téléphone" className="adm-input w-56" />
          <button type="submit" className="adm-btn">
            Chercher
          </button>
        </form>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <LeadStats />

      <details className="adm-card mb-5 p-4">
        <summary className="flex items-center gap-2 font-semibold">
          <Plus className="size-4 text-accent" />
          Ajouter un prospect
        </summary>
        <form action={addLead} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <label className="adm-field">
            Nom *
            <input name="name" required className="adm-input" />
          </label>
          <label className="adm-field">
            Société
            <input name="company" className="adm-input" />
          </label>
          <label className="adm-field">
            Téléphone (ou e-mail) *
            <input name="phone" className="adm-input" />
          </label>
          <label className="adm-field">
            E-mail
            <input name="email" type="email" className="adm-input" />
          </label>
          <label className="adm-field">
            Valeur estimée (DA)
            <input name="value" inputMode="decimal" className="adm-input" />
          </label>
          <label className="adm-field">
            Projet ou produit
            <select name="projectId" className="adm-input">
              <option value="">—</option>
              {projectList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Origine
            <input name="source" placeholder="salon, appel, recommandation…" className="adm-input" />
          </label>
          <label className="adm-field sm:col-span-2 xl:col-span-4">
            Besoin
            <textarea name="message" rows={2} className="adm-input" />
          </label>
          <Submit className="adm-btn adm-btn-dark justify-self-start">Ajouter</Submit>
        </form>
      </details>

      <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
        {PIPELINE.map((status) => {
          const list = open.filter((l) => l.status === status);
          return (
            <section key={status} className="rounded-2xl bg-black/[0.04] p-2.5">
              <h2 className="flex items-baseline justify-between px-1.5 pb-2 text-sm font-bold">
                <span>
                  {LEAD_STATUS[status].label} <span className="adm-muted">{list.length}</span>
                </span>
                <span className="adm-muted text-xs font-semibold">{value(list) ? formatDZD(value(list)) : ""}</span>
              </h2>
              <ul className="grid gap-2">
                {list.map((l) => (
                  <li key={l.id}>
                    <Link href={`/admin/prospects/${l.id}`} className="adm-card block p-3 hover:border-accent">
                      <p className="font-semibold">{l.name}</p>
                      {l.company && <p className="text-sm">{l.company}</p>}
                      <p className="adm-muted line-clamp-2 text-xs">{l.message || l.needs.join(", ") || l.items.map((i) => i.name).join(", ")}</p>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <Badge tone={l.type === "quote" ? "purple" : "gray"}>{LEAD_TYPE[l.type]}</Badge>
                        {l.valueCents ? <Badge tone="green">{formatDZD(l.valueCents)}</Badge> : null}
                        {l.followUpOn && <Badge tone={l.followUpOn <= day ? "red" : "blue"}>{formatDate(l.followUpOn)}</Badge>}
                      </div>
                    </Link>
                  </li>
                ))}
                {!list.length && <li className="adm-muted px-1.5 pb-2 text-xs">Rien ici.</li>}
              </ul>
            </section>
          );
        })}
      </div>

      <Card title="Gagnés et perdus récemment" className="mt-5">
        {closed.length === 0 ? (
          <Empty>Aucun dossier clos.</Empty>
        ) : (
          <Table head={["Prospect", "Résultat", "Valeur", "Date"]}>
            {closed.map((l) => (
              <tr key={l.id}>
                <td>
                  <Link href={`/admin/prospects/${l.id}`} className="font-semibold hover:text-accent">
                    {l.name}
                  </Link>
                  <span className="adm-muted"> {l.company}</span>
                </td>
                <td>
                  <Badge tone={LEAD_STATUS[l.status].tone}>{LEAD_STATUS[l.status].label}</Badge> <span className="adm-muted text-xs">{l.lostReason}</span>
                </td>
                <td>{l.valueCents ? formatDZD(l.valueCents) : "—"}</td>
                <td className="adm-muted">{formatDate(l.updatedAt)}</td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </>
  );
}
