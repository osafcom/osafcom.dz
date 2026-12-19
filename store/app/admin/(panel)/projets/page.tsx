import { and, asc, count, eq, inArray, ne } from "drizzle-orm";
import { Download, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Empty, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROJECT_KINDS, PROJECT_STAGES, leads, projects, tasks } from "@/lib/db/schema";
import { formatDate, today } from "@/lib/forms";
import { HEALTH, PROJECT_KIND, PROJECT_STAGE } from "@/lib/labels";
import portfolio from "@/lib/portfolio.json";
import { createProject, importPortfolio } from "./actions";
import { ProjectStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Projets" };

export default async function Projects({ searchParams }: PageProps<"/admin/projets">) {
  await requireUser();
  const search = await searchParams;
  const kind = PROJECT_KINDS.find((k) => k === search.type);
  const [rows, openTasks, openLeads] = await Promise.all([
    db.select().from(projects).orderBy(asc(projects.priority), asc(projects.name)),
    db.select({ id: tasks.projectId, n: count() }).from(tasks).where(ne(tasks.status, "done")).groupBy(tasks.projectId),
    db
      .select({ id: leads.projectId, n: count() })
      .from(leads)
      .where(and(inArray(leads.status, ["new", "contacted", "qualified", "proposal"])))
      .groupBy(leads.projectId),
  ]);
  const have = new Set(rows.map((p) => p.slug));
  const missing = portfolio.filter((p) => !have.has(p.slug)).length;
  const shown = kind ? rows.filter((p) => p.kind === kind) : rows;
  const tally = (list: { id: string | null; n: number }[], id: string) => list.find((r) => r.id === id)?.n ?? 0;
  const day = today();

  return (
    <>
      <PageHeader title="Projets" subtitle={`${rows.length} projet(s). Priorité 1 : ceux qui avancent cette semaine.`}>
        {missing > 0 && (
          <form action={importPortfolio}>
            <Submit className="adm-btn">
              <Download className="size-4" />
              Importer le portfolio du site ({missing})
            </Submit>
          </form>
        )}
      </PageHeader>
      <Flash searchParams={searchParams} />
      <ProjectStats />

      <Card className="mb-5">
        <form action={createProject} className="flex flex-wrap items-end gap-3">
          <label className="adm-field min-w-52 flex-1">
            Nouveau projet
            <input name="name" required placeholder="Nom du projet" className="adm-input" />
          </label>
          <label className="adm-field">
            Type
            <select name="kind" className="adm-input">
              {PROJECT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {PROJECT_KIND[k]}
                </option>
              ))}
            </select>
          </label>
          <label className="adm-field">
            Étape
            <select name="stage" className="adm-input">
              {PROJECT_STAGES.map((s) => (
                <option key={s} value={s}>
                  {PROJECT_STAGE[s]}
                </option>
              ))}
            </select>
          </label>
          <Submit className="adm-btn adm-btn-dark">
            <Plus className="size-4" />
            Ajouter
          </Submit>
        </form>
      </Card>

      <nav className="mb-4 flex flex-wrap gap-2">
        <Link href="/admin/projets" className={`adm-btn ${kind ? "" : "adm-btn-dark"}`}>
          Tous
        </Link>
        {PROJECT_KINDS.map((k) => (
          <Link key={k} href={`/admin/projets?type=${k}`} className={`adm-btn ${kind === k ? "adm-btn-dark" : ""}`}>
            {PROJECT_KIND[k]} <span className="opacity-50">{rows.filter((p) => p.kind === k).length}</span>
          </Link>
        ))}
      </nav>

      {shown.length === 0 && <Empty>Aucun projet. Importez le portfolio du site pour démarrer.</Empty>}

      {PROJECT_STAGES.map((stage) => {
        const list = shown.filter((p) => p.stage === stage);
        if (!list.length) return null;
        return (
          <section key={stage} className="mb-6">
            <h2 className="adm-h2 mb-2">
              {PROJECT_STAGE[stage]} <span className="adm-muted">({list.length})</span>
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {list.map((p) => {
                const open = tally(openTasks, p.id);
                const wanted = tally(openLeads, p.id);
                return (
                  <Link key={p.id} href={`/admin/projets/${encodeURIComponent(p.slug)}`} className="adm-card flex flex-col gap-2 p-4 hover:border-accent">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold">{p.name}</p>
                        <p className="adm-muted text-xs">{[PROJECT_KIND[p.kind], p.sector].filter(Boolean).join(" · ")}</p>
                      </div>
                      <Badge tone={p.priority === 1 ? "orange" : p.priority === 2 ? "blue" : "gray"}>P{p.priority}</Badge>
                    </div>
                    <p className="line-clamp-2 text-sm">{p.nextAction ? `→ ${p.nextAction}` : <span className="adm-muted">{p.summary || "Définissez la prochaine action."}</span>}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
                      {p.health !== "on_track" && <Badge tone={HEALTH[p.health].tone}>{HEALTH[p.health].label}</Badge>}
                      {p.nextActionDue && <Badge tone={p.nextActionDue <= day ? "red" : "gray"}>{formatDate(p.nextActionDue)}</Badge>}
                      {open > 0 && <Badge>{open} tâche(s)</Badge>}
                      {wanted > 0 && <Badge tone="green">{wanted} prospect(s)</Badge>}
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
