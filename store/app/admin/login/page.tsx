import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Flash } from "@/components/admin/ui";
import { currentUser } from "@/lib/auth";
import { login } from "../actions";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (await currentUser()) redirect("/admin");
  return (
    <main className="grid min-h-dvh place-items-center bg-night p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] text-white">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" className="mx-auto h-7 w-auto" />
        <p className="label mt-3 text-center text-accent">Hub</p>
        <div className="mt-7 rounded-2xl bg-white p-6 text-night">
          <Flash searchParams={searchParams} />
          <form action={login} className="grid gap-4">
            <label className="adm-field">
              E-mail
              <input name="email" type="email" required autoComplete="username" autoFocus className="adm-input" />
            </label>
            <label className="adm-field">
              Mot de passe
              <input name="password" type="password" required autoComplete="current-password" className="adm-input" />
            </label>
            <Submit>Se connecter</Submit>
          </form>
        </div>
      </div>
    </main>
  );
}
