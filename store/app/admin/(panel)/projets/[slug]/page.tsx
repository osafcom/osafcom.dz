import { asc, desc, eq } from "drizzle-orm";
import { Check, Circle, CircleDot, ExternalLink, GitBranch, Trash2, X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROJECT_HEALTH, PROJECT_KINDS, PROJECT_STAGES, TASK_AREAS, content, leads, projects, tasks, users } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { CHANNEL, CONTENT_STATUS, HEALTH, LEAD_STATUS, PROJECT_KIND, PROJECT_STAGE, TASK_AREA, TASK_STATUS } from "@/lib/labels";
import { addLaunchChecklist, addTask, deleteProject, deleteTask, saveProject, setTaskStatus } from "../actions";
import { OneProjectStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Projet" };

const NEXT = { todo: "doing", doing: "done", done: "todo" } as const;
const ICONS = { todo: Circle, doing: CircleDot, done: Check };

export default async function ProjectPage({ params, searchParams }: PageProps<"/admin/projets/[slug]">) {
  const me = await requireUser();
  const slug = decodeURIComponent((await params).slug);
  const [project] = await db.select().from(projects).where(eq(projects.slug, slug));
  if (!project) notFound();

  const [list, team, posts, wanted] = await Promise.all([
    db.select().from(tasks).where(eq(tasks.projectId, project.id)).orderBy(asc(tasks.dueOn), asc(tasks.createdAt)),
    db.select({ id: users.id, name: users.name }).from(users).where(eq(users.active, true)).orderBy(asc(users.name)),
    db.select().from(content).where(eq(content.projectId, project.id)).orderBy(desc(content.publishOn)).limit(10),
    db.select().from(leads).where(eq(leads.projectId, project.id)).orderBy(desc(leads.createdAt)).limit(10),
  ]);
  const done = list.filter((t) => t.status === "done").length;
  const day = today();
  const hidden = (extra: Record<string, string>) =>
    Object.entries({ slug: project.slug, ...extra }).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />);

  const choice = <T extends string>(name: string, label: string, values: readonly T[], labels: (v: T) => string, value: T) => (
    <label className="adm-field">
      {label}
      <select name={name} defaultValue={value} className="adm-input">
        {values.map((v) => (
          <option key={v} value={v}>
            {labels(v)}
          </option>
        ))}
      </select>
    </label>
  );
  const field = (name: string, label: string, value: string, type = "text", wide = false) => (
    <label className={`adm-field ${wide ? "sm:col-span-2" : ""}`}>
      {label}
      <input name={name} type={type} defaultValue={value} className="adm-input" />
    </label>
  );

  return (
    <>
      <PageHeader title={project.name} subtitle={[PROJECT_KIND[project.kind], project.sector, PROJECT_STAGE[project.stage]].filter(Boolean).join(" · ")}>
        <Link href="/admin/projets" className="adm-btn">
          Retour
        </Link>
        {/^https?:\/\//.test(project.url) && (
          <a href={project.url} target="_blank" rel="noopener noreferrer" className="adm-btn">
            <ExternalLink className="size-4" />
            Ouvrir
          </a>
        )}
        {/^https?:\/\//.test(project.repoUrl) && (
          <a href={project.repoUrl} target="_blank" rel="noopener noreferrer" className="adm-btn">
            <GitBranch className="size-4" />
            Code
          </a>
        )}
      </PageHeader>
      <Flash searchParams={searchParams} />
      <OneProjectStats projectId={project.id} />

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.1fr]">
        <div className="grid gap-5">
          <Card
            title={`Tâches (${done}/${list.length})`}
            action={
              <form action={addLaunchChecklist}>
                {hidden({ projectId: project.id })}
                <Submit className="adm-btn">Checklist de lancement</Submit>
              </form>
            }
          >
            {list.length > 0 && (
              <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-paper">
                <div className="h-full bg-accent" style={{ width: `${(done / list.length) * 100}%` }} />
              </div>
            )}
            {list.length === 0 && <Empty>Aucune tâche.</Empty>}
            {TASK_AREAS.map((area) => {
              const items = list.filter((t) => t.area === area);
              if (!items.length) return null;
              return (
                <div key={area} className="mb-4">
                  <p className="label adm-muted mb-1.5">{TASK_AREA[area]}</p>
                  <ul className="grid gap-1">
                    {items.map((task) => {
                      const Icon = ICONS[task.status];
                      return (
                        <li key={task.id} className="flex items-center gap-2.5 text-sm">
                          <form action={setTaskStatus}>
                            {hidden({ id: task.id, status: NEXT[task.status] })}
                            <button type="submit" title={`${TASK_STATUS[task.status]} : passer à « ${TASK_STATUS[NEXT[task.status]]} »`} aria-label={`${task.title} : ${TASK_STATUS[task.status]}`} className="grid size-6 place-items-center">
                              <Icon className={`size-4 ${task.status === "done" ? "text-emerald-600" : task.status === "doing" ? "text-accent" : "text-black/30"}`} />
                            </button>
                          </form>
                          <span className={`flex-1 ${task.status === "done" ? "adm-muted line-through" : ""}`}>
                            {task.title}
                            {task.assigneeId && <span className="adm-muted"> · {team.find((u) => u.id === task.assigneeId)?.name}</span>}
                          </span>
                          {task.dueOn && <span className={`text-xs ${task.status !== "done" && task.dueOn <= day ? "font-semibold text-rose-700" : "adm-muted"}`}>{formatDate(task.dueOn)}</span>}
                          <form action={deleteTask}>
                            {hidden({ id: task.id })}
                            <button type="submit" aria-label={`Supprimer ${task.title}`} className="p-1 text-black/25 hover:text-rose-700">
                              <X className="size-3.5" />
                            </button>
                          </form>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
            <form action={addTask} className="mt-3 grid gap-2 border-t border-black/5 pt-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
              {hidden({ projectId: project.id })}
              <input name="title" required placeholder="Nouvelle tâche" aria-label="Nouvelle tâche" className="adm-input" />
              <select name="area" aria-label="Domaine" className="adm-input">
                {TASK_AREAS.map((a) => (
                  <option key={a} value={a}>
                    {TASK_AREA[a]}
                  </option>
                ))}
              </select>
              <select name="assigneeId" aria-label="Responsable" defaultValue={me.id} className="adm-input">
                <option value="">Personne</option>
                {team.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
              <input name="dueOn" type="date" aria-label="Échéance" className="adm-input" />
              <Submit className="adm-btn adm-btn-dark">Ajouter</Submit>
            </form>
          </Card>

          <Card title="Prospects liés" action={<Link href="/admin/prospects" className="text-sm font-semibold text-accent">Prospects</Link>}>
            {wanted.length === 0 ? (
              <Empty>Aucun prospect rattaché.</Empty>
            ) : (
              <ul className="grid gap-2 text-sm">
                {wanted.map((l) => (
                  <li key={l.id} className="flex justify-between gap-3">
                    <Link href={`/admin/prospects/${l.id}`} className="hover:text-accent">
                      {l.name} {l.company && `· ${l.company}`}
                    </Link>
                    <Badge tone={LEAD_STATUS[l.status].tone}>{LEAD_STATUS[l.status].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Marketing" action={<Link href="/admin/marketing" className="text-sm font-semibold text-accent">Calendrier</Link>}>
            {posts.length === 0 ? (
              <Empty>Aucun contenu prévu.</Empty>
            ) : (
              <ul className="grid gap-2 text-sm">
                {posts.map((c) => (
                  <li key={c.id} className="flex flex-wrap justify-between gap-2">
                    <span>
                      {c.title} <span className="adm-muted">· {CHANNEL[c.channel]} · {formatDate(c.publishOn)}</span>
                    </span>
                    <Badge tone={CONTENT_STATUS[c.status].tone}>{CONTENT_STATUS[c.status].label}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card title="Fiche">
          <form key={project.updatedAt.getTime()} action={saveProject} className="grid gap-3 sm:grid-cols-2">
            {hidden({ id: project.id })}
            {field("nextAction", "Prochaine action (une seule, concrète)", project.nextAction, "text", true)}
            {field("nextActionDue", "Pour le", project.nextActionDue ?? "", "date")}
            {choice("priority", "Priorité", ["1", "2", "3"] as const, (v) => ({ "1": "1 · cette semaine", "2": "2 · ensuite", "3": "3 · plus tard" })[v], String(project.priority) as "1" | "2" | "3")}
            {choice("stage", "Étape", PROJECT_STAGES, (s) => PROJECT_STAGE[s], project.stage)}
            {choice("health", "Santé", PROJECT_HEALTH, (h) => HEALTH[h].label, project.health)}
            {choice("kind", "Type", PROJECT_KINDS, (k) => PROJECT_KIND[k], project.kind)}
            <label className="adm-field">
              Responsable
              <select name="ownerId" defaultValue={project.ownerId ?? ""} className="adm-input">
                <option value="">Personne</option>
                {team.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
            {field("name", "Nom", project.name)}
            {field("sector", "Secteur", project.sector)}
            {field("url", "Adresse en ligne", project.url)}
            {field("repoUrl", "Dépôt de code", project.repoUrl)}
            {field("stack", "Technologies (séparées par des virgules)", project.stack.join(", "), "text", true)}
            <label className="adm-field sm:col-span-2">
              Résumé
              <textarea name="summary" rows={3} defaultValue={project.summary} className="adm-input" />
            </label>
            <label className="adm-field sm:col-span-2">
              Notes (prix, clients, idées, accès…)
              <textarea name="notes" rows={6} defaultValue={project.notes} className="adm-input" />
            </label>
            <Submit className="adm-btn adm-btn-primary justify-self-start">Enregistrer</Submit>
          </form>
          {me.role === "owner" && (
            <form action={deleteProject} className="mt-4 border-t border-black/5 pt-3">
              <input type="hidden" name="id" value={project.id} />
              <Submit className="adm-btn adm-btn-danger" confirm={`Supprimer le projet « ${project.name} » et ses tâches ?`}>
                <Trash2 className="size-4" />
                Supprimer le projet
              </Submit>
            </form>
          )}
        </Card>
      </div>
    </>
  );
}
