import { AlertTriangle, CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import type { Tone } from "@/lib/labels";

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: React.ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="adm-title">{title}</h1>
        {subtitle && <p className="adm-muted mt-1 text-sm">{subtitle}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap gap-2">{children}</div>}
    </header>
  );
}

export const Badge = ({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) => (
  <span className={`badge badge-${tone}`}>{children}</span>
);

export function Card({ title, action, children, className = "" }: { title?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`adm-card p-4 sm:p-5 ${className}`}>
      {(title || action) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="adm-h2">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, hint, href }: { label: string; value: React.ReactNode; hint?: string; href?: string }) {
  const body = (
    <>
      <p className="adm-muted text-xs font-semibold uppercase tracking-wide">{label}</p>
      <p className="mt-1.5 whitespace-nowrap text-lg font-extrabold sm:text-2xl">{value}</p>
      {hint && <p className="adm-muted mt-0.5 text-xs">{hint}</p>}
    </>
  );
  return href ? (
    <Link href={href} className="adm-card block p-4 hover:border-accent">
      {body}
    </Link>
  ) : (
    <div className="adm-card p-4">{body}</div>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="adm-muted py-6 text-center text-sm">{children}</p>;

export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  const scope = `cols-${useId().replace(/\W/g, "")}`;
  // On a phone each row is a small card and each cell shows its column's name (see globals.css).
  const labels = head
    .map((name, i) => {
      const cell = `.${scope} td:nth-child(${i + 1})`;
      return typeof name === "string" && name ? `${cell}::before{content:${JSON.stringify(name)}}` : `${cell}{text-align:start}`;
    })
    .join("");
  return (
    <div className="adm-card overflow-x-auto">
      <style dangerouslySetInnerHTML={{ __html: `@media (max-width:639px){${labels}}` }} />
      <table className={`adm-table adm-cards ${scope}`}>
        <thead>
          <tr>
            {head.map((cell, i) => (
              <th key={i}>{cell}</th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

const FLASH: Record<string, [ok: boolean, text: string]> = {
  saved: [true, "Enregistré."],
  created: [true, "Ajouté."],
  deleted: [true, "Supprimé."],
  status: [true, "Statut mis à jour."],
  payment: [true, "Paiement enregistré."],
  imported: [true, "Import terminé : {n} élément(s)."],
  checklist: [true, "Tâches ajoutées : {n}."],
  erpok: [true, "Envoyé à l’ERP."],
  erptest: [true, "Connexion ERP réussie."],
  password: [true, "Mot de passe modifié."],
  invalid: [false, "Vérifiez les champs du formulaire."],
  price: [false, "Le prix n’est pas un montant valide."],
  duplicate: [false, "Ce nom, cette référence ou cet e-mail existe déjà."],
  transition: [false, "Ce changement de statut n’est pas possible."],
  owner: [false, "Réservé au propriétaire du compte."],
  image: [false, "Image refusée (formats JPG, PNG ou WebP, 10 Mo maximum)."],
  csv: [false, "Fichier CSV illisible. Colonnes attendues : name, price (puis sku, brand, category, stock…)."],
  erp: [false, "L’ERP n’a pas accepté la demande. Le détail est affiché dans la page concernée."],
  erpoff: [false, "La connexion ERP n’est pas configurée sur ce serveur."],
  short: [false, "Le mot de passe doit faire au moins 10 caractères."],
  credentials: [false, "E-mail ou mot de passe incorrect."],
  wrong: [false, "Mot de passe actuel incorrect."],
  rate: [false, "Trop de tentatives. Réessayez dans quelques minutes."],
  noitems: [false, "Aucun article de cette demande n’existe dans le catalogue."],
  stock: [false, "Stock insuffisant ou article retiré de la vente."],
  last: [false, "Il doit rester au moins un compte propriétaire actif."],
  quotesent: [true, "Devis émis et signé. Partagez-le avec le client."],
  mailed: [true, "E-mail envoyé au client."],
  nomail: [false, "E-mail non envoyé ({why}). Partagez le lien."],
  testmail: [true, "E-mail de test envoyé. Vérifiez la boîte de réception (et les indésirables)."],
  delivered: [true, "Livraison enregistrée et garanties ouvertes."],
  invoiced: [true, "Facture émise."],
  credited: [true, "Facture annulée par un avoir."],
  nodelivery: [false, "Rien à livrer : toutes les quantités sont déjà sur un bon de livraison."],
  notified: [true, "Notification envoyée."],
  pdf: [false, "Le fichier doit être un PDF de 8 Mo maximum."],
  haspayments: [false, "Annulez d’abord les paiements de cet achat dans Finances."],
  filed: [true, "Déclaration enregistrée."],
  unbalanced: [false, "Écriture refusée : le total débit doit égaler le total crédit."],
  recorded: [true, "Facture antérieure enregistrée."],
  noprices: [false, "Saisissez d’abord le bordereau des prix (onglet Prix) ou rattachez un devis."],
  ordered: [true, "Devis accepté : la commande et le bon de commande sont créés."],
  attached: [true, "Commande rattachée au marché."],
  detached: [true, "Commande détachée du marché."],
  paylink: [true, "Lien de paiement créé. Envoyez-le au client."],
  payamount: [false, "Montant non valide : au moins 50 DA, au plus le reste dû."],
  paypending: [false, "La SATIM n’a pas confirmé ce paiement."],
};

export async function Flash({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const search = await searchParams;
  const entry = FLASH[String(search.flash ?? "")];
  if (!entry) return null;
  const [ok, text] = entry;
  const Icon = ok ? CheckCircle2 : AlertTriangle;
  return (
    <p role="status" className={`no-print mb-4 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium ${ok ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-rose-300 bg-rose-50 text-rose-900"}`}>
      <Icon className="size-4 shrink-0" />
      {text.replace("{n}", String(Number(search.n) || 0)).replace("{why}", String(search.why ?? "").slice(0, 200) || "envoi impossible")}
    </p>
  );
}
