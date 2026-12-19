import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Submit } from "@/components/admin/buttons";
import { Card, Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { deliveredQuantities, orderLines } from "@/lib/documents/flow";
import { isUuid } from "@/lib/forms";
import { wilayas } from "@/lib/wilayas";
import { prepareDelivery } from "../../documents";

export const metadata: Metadata = { title: "Préparer la livraison" };

export default async function PrepareDelivery({ params, searchParams }: PageProps<"/admin/commandes/[id]/livraison">) {
  await requireUser();
  const { id } = await params;
  const source = isUuid(id) ? await orderLines(id) : null;
  if (!source) notFound();
  const { order, lines, docs } = source;
  if (["cancelled", "returned"].includes(order.status)) redirect(`/admin/commandes/${id}`);
  const done = deliveredQuantities(docs, lines.length);
  const address = [order.address, order.commune, wilayas.find((w) => w.code === order.wilaya)?.fr].filter(Boolean).join(", ");

  return (
    <>
      <PageHeader title="Préparer la livraison" subtitle={`Commande ${order.reference} · ${order.company || order.customerName}`}>
        <Link href={`/admin/commandes/${order.id}`} className="adm-btn">
          Retour
        </Link>
      </PageHeader>
      <Flash searchParams={searchParams} />
      <form action={prepareDelivery} className="grid gap-5">
        <input type="hidden" name="orderId" value={order.id} />
        <input type="hidden" name="count" value={lines.length} />
        <Card title="Ce qui part">
          <ul className="grid gap-4">
            {lines.map((line, i) => {
              const left = line.quantity - done[i];
              const goods = line.name !== "Frais de livraison";
              return (
                <li key={i} className="grid gap-2 rounded-xl border border-black/10 p-3 sm:grid-cols-[1fr_8rem]">
                  <div>
                    <p className="font-semibold">{line.name}</p>
                    <p className="adm-muted text-xs">
                      Commandé : {line.quantity} · déjà sur un bon : {done[i]}
                      {line.warrantyMonths ? ` · garantie ${line.warrantyMonths} mois` : ""}
                    </p>
                  </div>
                  <label className="adm-field">
                    Quantité
                    <input type="number" name={`quantity-${i}`} min={0} max={left} defaultValue={goods ? left : 0} className="adm-input" />
                  </label>
                  {goods && !!line.warrantyMonths && left > 0 && (
                    <label className="adm-field sm:col-span-2">
                      Numéros de série (un par ligne, pour la garantie)
                      <textarea name={`serials-${i}`} rows={Math.min(left, 4)} className="adm-input font-mono" />
                    </label>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
        <Card title="Transport">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="adm-field sm:col-span-2">
              Adresse de livraison
              <input name="address" defaultValue={address} className="adm-input" />
            </label>
            <label className="adm-field">
              Livreur ou transporteur
              <input name="driverName" className="adm-input" />
            </label>
            <label className="adm-field">
              Carte d’identité ou permis du livreur
              <input name="driverId" className="adm-input" />
            </label>
            <label className="adm-field">
              Immatriculation du véhicule
              <input name="vehicle" className="adm-input" />
            </label>
          </div>
        </Card>
        <Submit className="adm-btn adm-btn-primary justify-self-start">Créer le bon de livraison</Submit>
      </form>
    </>
  );
}
