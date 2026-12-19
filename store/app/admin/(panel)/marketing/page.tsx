import { asc, desc, eq } from "drizzle-orm";
import { ExternalLink, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CONTENT_CHANNELS, CONTENT_STATUSES, content, projects } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { CHANNEL, CONTENT_STATUS } from "@/lib/labels";
import { formatDZD } from "@/lib/money";
import { addContent, deleteContent, updateContent } from "./actions";
import { MarketingStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Marketing" };

export default async function Marketing({ searchParams }: PageProps<"/admin/marketing">) {
  await requireUser();
  const [rows, projectList] = await Promise.all([
    db
      .select({ item: content, project: projects.name })
      .from(content)
      .leftJoin(projects, eq(projects.id, content.projectId))
      .orderBy(asc(content.publishOn), desc(content.createdAt))
      .limit(400),
    db.select({ id: projects.id, name: projects.name }).from(projects).orderBy(asc(projects.name)),
  ]);

  const day = today();
  const week = new Date(Date.parse(day) + 7 * 86_400_000).toISOString().slice(0, 10);
  const pending = rows.filter((r) => r.item.status !== "published");
  const groups = [
    { title: "En retard", list: pending.filter((r) => r.item.publishOn && r.item.publishOn < day) },
    { title: "Les 7 prochains jours", list: pending.filter((r) => r.item.publishOn && r.item.publishOn >= day && r.item.publishOn <= week) },
    { title: "Plus tard", list: pending.filter((r) => r.item.publishOn && r.item.publishOn > week) },
    { title: "Idées sans date", list: pending.filter((r) => !r.item.publishOn) },
    { title: "Publié", list: rows.filter((r) => r.item.status === "published").reverse().slice(0, 20) },
  ];
  const monthBudget = rows.filter((r) => r.item.publishOn?.startsWith(day.slice(0, 7))).reduce((sum, r) => sum + r.item.budgetCents, 0);

  return (
    <>
      <PageHeader title="Marketing" subtitle={`Budget prévu ce mois : ${formatDZD(monthBudget)}`} />
      <Flash searchParams={searchParams} />
      <MarketingStats />

      <Card title="Nouveau contenu" className="mb-5">
        <form action={addContent} className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="adm-field xl:col-span-2">
            Titre *
            <input name="title" required placeholder="Vidéo démo Capital POS" className="adm-input" />
          </label>
          <label className="adm-field">
            Canal
            <select name="channel" className="adm-input">
              {CONTENT_CHANNELS.map((c) => (
                <option key={c} value={c}>
                  {CHANNEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Projet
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
            Publication
            <input name="publishOn" type="date" className="adm-input" />
          </label>
          <label className="adm-field">
            État
            <select name="status" className="adm-input">
              {CONTENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {CONTENT_STATUS[s].label}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Budget (DA)
            <input name="budget" inputMode="decimal" className="adm-input" />
          </label>
          <label className="adm-field xl:col-span-4">
            Notes (texte, visuel, cible)
            <input name="notes" className="adm-input" />
          </label>
          <Submit className="adm-btn adm-btn-dark">Ajouter</Submit>
        </form>
      </Card>

      {rows.length === 0 && <Empty>Le calendrier est vide. Commencez par trois publications pour votre produit prioritaire.</Empty>}

      {groups.map(
        ({ title, list }) =>
          list.length > 0 && (
            <section key={title} className="mb-5">
              <h2 className={`adm-h2 mb-2 ${title === "En retard" ? "text-rose-700" : ""}`}>
                {title} <span className="adm-muted">({list.length})</span>
              </h2>
              <ul className="adm-card divide-y divide-black/5">
                {list.map(({ item, project }) => (
                  <li key={item.id} className="flex flex-wrap items-center gap-3 p-3">
                    <div className="min-w-56 flex-1">
                      <p className="font-semibold">
                        {item.title}
                        {/^https?:\/\//.test(item.url) && (
                          <a href={item.url} target="_blank" rel="noopener noreferrer" aria-label="Ouvrir la publication" className="ms-2 inline-block text-accent">
                            <ExternalLink className="size-3.5" />
                          </a>
                        )}
                      </p>
                      <p className="adm-muted text-xs">
                        {[CHANNEL[item.channel], project, item.publishOn && formatDate(item.publishOn), item.budgetCents ? formatDZD(item.budgetCents) : "", item.notes].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <Badge tone={CONTENT_STATUS[item.status].tone}>{CONTENT_STATUS[item.status].label}</Badge>
                    <details className="text-sm">
                      <summary className="font-semibold text-accent">Modifier</summary>
                      <form action={updateContent} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="id" value={item.id} />
                        <select name="status" defaultValue={item.status} aria-label="État" className="adm-input !w-36">
                          {CONTENT_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {CONTENT_STATUS[s].label}
                            </option>
                          ))}
                        </select>
                        <input name="publishOn" type="date" defaultValue={item.publishOn ?? ""} aria-label="Publication" className="adm-input !w-40" />
                        <input name="url" defaultValue={item.url} placeholder="Lien publié" aria-label="Lien" className="adm-input !w-52" />
                        <Submit className="adm-btn">OK</Submit>
                      </form>
                    </details>
                    <form action={deleteContent}>
                      <input type="hidden" name="id" value={item.id} />
                      <Submit className="p-1 text-black/30 hover:text-rose-700" confirm={`Supprimer « ${item.title} » ?`} aria-label="Supprimer">
                        <Trash2 className="size-4" />
                      </Submit>
                    </form>
                  </li>
                ))}
              </ul>
            </section>
          ),
      )}
    </>
  );
}
