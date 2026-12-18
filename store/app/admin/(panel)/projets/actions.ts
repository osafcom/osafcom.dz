"use server";

import { and, eq, inArray } from "drizzle-orm";
import { redirect } from "next/navigation";
import { requireOwner, requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { PROJECT_HEALTH, PROJECT_KINDS, PROJECT_STAGES, TASK_AREAS, TASK_STATUSES, projects, tasks } from "@/lib/db/schema";
import { int, isUuid, isoDate, oneOf, str, uuidOrNull } from "@/lib/forms";
import { LAUNCH_CHECKLIST } from "@/lib/launch-checklist";
import portfolio from "@/lib/portfolio.json";
import { slugify } from "@/lib/text";

async function freeSlug(name: string): Promise<string> {
  const root = slugify(name);
  for (let i = 1; ; i++) {
    const slug = i === 1 ? root : `${root}-${i}`;
    const [taken] = await db.select({ id: projects.id }).from(projects).where(eq(projects.slug, slug));
    if (!taken) return slug;
  }
}

/** Only ever a path inside the projects section, whatever the form says. */
function returnTo(form: FormData): string {
  const slug = str(form, "slug", 100);
  return /^[a-z0-9\u0621-\u064a-]+$/.test(slug) ? `/admin/projets/${encodeURIComponent(slug)}` : "/admin/projets";
}

export async function createProject(form: FormData) {
  await requireUser();
  const name = str(form, "name", 120);
  if (!name) redirect("/admin/projets?flash=invalid");
  const slug = await freeSlug(name);
  await db.insert(projects).values({ name, slug, kind: oneOf(form, "kind", PROJECT_KINDS, "product"), stage: oneOf(form, "stage", PROJECT_STAGES, "idea") });
  redirect(`/admin/projets/${encodeURIComponent(slug)}?flash=created`);
}

export async function importPortfolio() {
  await requireUser();
  const inserted = await db
    .insert(projects)
    .values(portfolio.map((p) => ({ ...p, stage: PROJECT_STAGES.find((s) => s === p.stage) ?? "building" })))
    .onConflictDoNothing({ target: projects.slug })
    .returning({ id: projects.id });
  redirect(`/admin/projets?flash=imported&n=${inserted.length}`);
}

export async function saveProject(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const name = str(form, "name", 120);
  if (!isUuid(id) || !name) redirect(`${returnTo(form)}?flash=invalid`);
  await db
    .update(projects)
    .set({
      name,
      summary: str(form, "summary", 2000),
      sector: str(form, "sector", 60),
      kind: oneOf(form, "kind", PROJECT_KINDS, "product"),
      stage: oneOf(form, "stage", PROJECT_STAGES, "building"),
      priority: int(form, "priority", 2, 1, 3),
      health: oneOf(form, "health", PROJECT_HEALTH, "on_track"),
      ownerId: uuidOrNull(form, "ownerId"),
      url: str(form, "url", 500),
      repoUrl: str(form, "repoUrl", 500),
      stack: str(form, "stack", 500)
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      nextAction: str(form, "nextAction", 300),
      nextActionDue: isoDate(form, "nextActionDue"),
      notes: str(form, "notes", 8000),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, id));
  redirect(`${returnTo(form)}?flash=saved`);
}

export async function deleteProject(form: FormData) {
  await requireOwner();
  const id = str(form, "id");
  if (isUuid(id)) await db.delete(projects).where(eq(projects.id, id));
  redirect("/admin/projets?flash=deleted");
}

export async function addTask(form: FormData) {
  await requireUser();
  const title = str(form, "title", 200);
  const projectId = uuidOrNull(form, "projectId");
  if (title) {
    await db.insert(tasks).values({
      title,
      projectId,
      area: oneOf(form, "area", TASK_AREAS, "development"),
      assigneeId: uuidOrNull(form, "assigneeId"),
      dueOn: isoDate(form, "dueOn"),
    });
  }
  redirect(`${returnTo(form)}?flash=${title ? "created" : "invalid"}`);
}

export async function setTaskStatus(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  const status = oneOf(form, "status", TASK_STATUSES, "todo");
  if (isUuid(id)) {
    await db
      .update(tasks)
      .set({ status, doneAt: status === "done" ? new Date() : null })
      .where(eq(tasks.id, id));
  }
  redirect(returnTo(form));
}

export async function deleteTask(form: FormData) {
  await requireUser();
  const id = str(form, "id");
  if (isUuid(id)) await db.delete(tasks).where(eq(tasks.id, id));
  redirect(returnTo(form));
}

export async function addLaunchChecklist(form: FormData) {
  await requireUser();
  const projectId = uuidOrNull(form, "projectId");
  if (!projectId) redirect("/admin/projets");
  const existing = await db
    .select({ title: tasks.title })
    .from(tasks)
    .where(
      and(
        eq(tasks.projectId, projectId!),
        inArray(
          tasks.title,
          LAUNCH_CHECKLIST.map(([, title]) => title),
        ),
      ),
    );
  const have = new Set(existing.map((t) => t.title));
  const missing = LAUNCH_CHECKLIST.filter(([, title]) => !have.has(title));
  if (missing.length) await db.insert(tasks).values(missing.map(([area, title]) => ({ projectId, area, title })));
  redirect(`${returnTo(form)}?flash=checklist&n=${missing.length}`);
}
