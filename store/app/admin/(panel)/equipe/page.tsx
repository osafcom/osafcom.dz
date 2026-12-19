import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import { Submit } from "@/components/admin/buttons";
import { Badge, Card, Flash, PageHeader, Table } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { formatDate } from "@/lib/forms";
import { MIN_PASSWORD_LENGTH } from "@/lib/password";
import { addUser, changeOwnPassword, resetPassword, setActive } from "./actions";
import { TeamStats } from "@/components/admin/stats";

export const metadata: Metadata = { title: "Équipe" };

export default async function Team({ searchParams }: PageProps<"/admin/equipe">) {
  const me = await requireUser();
  const owner = me.role === "owner";
  const rows = await db.select().from(users).orderBy(asc(users.name));
  const secret = (name: string, label: string, autoComplete: string) => (
    <label className="adm-field">
      {label}
      <input name={name} type="password" required minLength={name === "current" ? 1 : MIN_PASSWORD_LENGTH} autoComplete={autoComplete} className="adm-input" />
    </label>
  );

  return (
    <>
      <PageHeader title="Équipe" subtitle="Les personnes qui ont accès au Hub." />
      <Flash searchParams={searchParams} />
      <TeamStats />
      <Table head={["Nom", "Rôle", "Dernière connexion", "Accès", ""]}>
        {rows.map((u) => (
          <tr key={u.id}>
            <td>
              <div className="font-semibold">{u.name}</div>
              <div className="adm-muted text-xs">{u.email}</div>
            </td>
            <td>{u.role === "owner" ? "Propriétaire" : "Équipe"}</td>
            <td className="adm-muted">{formatDate(u.lastLoginAt, true)}</td>
            <td>
              <Badge tone={u.active ? "green" : "gray"}>{u.active ? "Actif" : "Désactivé"}</Badge>
            </td>
            <td>
              {owner && u.id !== me.id && (
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <details>
                    <summary className="text-xs font-semibold">Nouveau mot de passe</summary>
                    <form action={resetPassword} className="mt-2 flex gap-2">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="password" type="password" required minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" className="adm-input w-44" aria-label="Nouveau mot de passe" />
                      <Submit className="adm-btn">Valider</Submit>
                    </form>
                  </details>
                  <form action={setActive}>
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="active" value={u.active ? "0" : "1"} />
                    <Submit className="adm-btn" confirm={u.active ? `Désactiver l’accès de ${u.name} ?` : undefined}>
                      {u.active ? "Désactiver" : "Réactiver"}
                    </Submit>
                  </form>
                </div>
              )}
            </td>
          </tr>
        ))}
      </Table>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        {owner && (
          <Card title="Ajouter une personne">
            <form action={addUser} className="grid gap-3 sm:grid-cols-2">
              <label className="adm-field">
                Nom
                <input name="name" required className="adm-input" />
              </label>
              <label className="adm-field">
                E-mail
                <input name="email" type="email" required autoComplete="off" className="adm-input" />
              </label>
              {secret("password", `Mot de passe (${MIN_PASSWORD_LENGTH} caractères min.)`, "new-password")}
              <label className="adm-field">
                Rôle
                <select name="role" className="adm-input">
                  <option value="staff">Équipe</option>
                  <option value="owner">Propriétaire</option>
                </select>
              </label>
              <Submit className="adm-btn adm-btn-dark justify-self-start">Ajouter</Submit>
            </form>
          </Card>
        )}
        <Card title="Mon mot de passe">
          <form action={changeOwnPassword} className="grid gap-3 sm:grid-cols-2">
            {secret("current", "Actuel", "current-password")}
            {secret("next", "Nouveau", "new-password")}
            <Submit className="adm-btn justify-self-start">Changer</Submit>
          </form>
        </Card>
      </div>
    </>
  );
}
