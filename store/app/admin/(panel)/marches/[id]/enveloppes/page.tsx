import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PrintButton } from "@/components/admin/print-button";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { markets } from "@/lib/db/schema";
import { isUuid } from "@/lib/forms";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Enveloppes" };

/** Labels for the three sealed envelopes and the anonymous outer one, one per page. */
export default async function Envelopes({ params }: PageProps<"/admin/marches/[id]/enveloppes">) {
  await requireUser();
  const { id } = await params;
  const [m] = isUuid(id) ? await db.select().from(markets).where(eq(markets.id, id)) : [];
  if (!m) notFound();
  const store = await getSettings();
  const call = m.procedure === "consultation" ? "Consultation" : "Appel d’offres";
  const inside = ["Dossier de candidature", "Offre technique", "Offre financière"];
  return (
    <div className="grid gap-6">
      <div className="no-print flex items-center justify-between gap-3">
        <p className="adm-muted text-sm">Imprimez et collez chaque étiquette sur son enveloppe cachetée. L’enveloppe extérieure ne porte pas le nom de la société.</p>
        <PrintButton />
      </div>
      {inside.map((name) => (
        <section key={name} className="adm-card break-after-page border-2 !border-black p-8 text-center">
          <p className="text-lg">{store.legalName}</p>
          <p className="mt-6 text-3xl font-black uppercase">{name}</p>
          <p className="mt-6 text-lg">
            {call} {m.reference && `n° ${m.reference}`}
          </p>
          <p className="mt-2 text-lg">{m.title}</p>
          {m.lot && <p className="mt-1">{m.lot}</p>}
          <p className="mt-6">À : {m.authority}</p>
        </section>
      ))}
      <section className="adm-card border-4 !border-black p-10 text-center">
        <p className="text-2xl font-black uppercase">À n’ouvrir que par la commission d’ouverture des plis et d’évaluation des offres</p>
        <p className="mt-8 text-xl">
          {call} {m.reference && `n° ${m.reference}`}
        </p>
        <p className="mt-2 text-xl">{m.title}</p>
        {m.lot && <p className="mt-1 text-lg">{m.lot}</p>}
        <p className="mt-8 text-lg">{m.authority}</p>
      </section>
    </div>
  );
}
