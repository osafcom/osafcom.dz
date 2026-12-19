"use client";

import {
  Banknote,
  BarChart3,
  BookOpenCheck,
  Building2,
  Gavel,
  Landmark,
  NotebookPen,
  Scale,
  ShoppingBasket,
  CalendarDays,
  Contact,
  ExternalLink,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Receipt,
  RefreshCw,
  Rocket,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  UserSquare2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

const groups = [
  {
    title: "Pilotage",
    links: [
      { href: "/admin", label: "Tableau de bord", icon: LayoutDashboard },
      { href: "/admin/statistiques", label: "Statistiques", icon: BarChart3 },
    ],
  },
  {
    title: "Ventes",
    links: [
      { href: "/admin/marches", label: "Marchés publics", icon: Gavel },
      { href: "/admin/devis", label: "Devis", icon: FileText, key: "requests" },
      { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart, key: "orders" },
      { href: "/admin/livraisons", label: "Livraisons", icon: Truck },
      { href: "/admin/factures", label: "Factures", icon: Receipt },
      { href: "/admin/clients", label: "Clients", icon: Contact },
    ],
  },
  {
    title: "Achats",
    links: [
      { href: "/admin/achats", label: "Achats & dépenses", icon: ShoppingBasket },
      { href: "/admin/fournisseurs", label: "Fournisseurs", icon: Building2 },
      { href: "/admin/consultations", label: "Comparer les offres", icon: Scale },
    ],
  },
  {
    title: "Comptabilité",
    links: [
      { href: "/admin/finances", label: "Finances", icon: Banknote },
      { href: "/admin/declarations", label: "Déclarations G50", icon: Landmark },
      { href: "/admin/bilan", label: "Bilan & IBS", icon: BookOpenCheck },
      { href: "/admin/ecritures", label: "Écritures", icon: NotebookPen },
    ],
  },
  {
    title: "Suivi",
    links: [
      { href: "/admin/prospects", label: "Prospects", icon: UserSquare2, key: "leads" },
      { href: "/admin/projets", label: "Projets", icon: Rocket },
      { href: "/admin/marketing", label: "Marketing", icon: CalendarDays },
      { href: "/admin/garanties", label: "Garanties & SAV", icon: ShieldCheck },
    ],
  },
  {
    title: "Système",
    links: [
      { href: "/admin/produits", label: "Produits & services", icon: Package },
      { href: "/admin/categories", label: "Catégories", icon: Tags },
      { href: "/admin/equipe", label: "Équipe", icon: Users },
      { href: "/admin/reglages", label: "Réglages", icon: Settings },
    ],
  },
];

/** The phone's bottom bar; everything else is behind "Menu". */
const tabs = [
  { href: "/admin", label: "Accueil", icon: LayoutDashboard },
  { href: "/admin/marches", label: "Marchés", icon: Gavel },
  { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart, key: "orders" },
  { href: "/admin/factures", label: "Factures", icon: Receipt },
];

const Count = ({ value, className }: { value: number; className: string }) =>
  value ? <span className={`rounded-full bg-accent px-1.5 text-[0.7rem] font-bold text-night ${className}`}>{value}</span> : null;

export function Sidebar({
  user,
  counts,
  storeHref,
  logout,
}: {
  user: { name: string; role: string };
  counts: Record<string, number>;
  storeHref: string;
  logout: () => Promise<void>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    <>
      <aside className="no-print sticky top-0 z-30 bg-coal pt-[env(safe-area-inset-top)] text-white lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:pt-0">
        <div className="flex h-14 items-center justify-between px-5">
          <Link href="/admin" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" className="h-4 w-auto" />
            <span className="label rounded-full border border-accent/50 px-2 py-0.5 text-accent">Hub</span>
          </Link>
          {/* An installed app has no browser reload button. */}
          <button type="button" className="p-2 lg:hidden" onClick={() => startRefresh(() => router.refresh())} aria-label="Actualiser">
            <RefreshCw className={`size-5 ${refreshing ? "animate-spin" : ""}`} />
          </button>
        </div>
        <div
          className={`${open ? "fixed inset-x-0 top-[calc(3.5rem+env(safe-area-inset-top))] bottom-0 overflow-y-auto overscroll-contain bg-coal pb-[calc(6rem+env(safe-area-inset-bottom))]" : "hidden"} lg:static lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto lg:pb-4`}
        >
          {/* A grid of tiles on the phone, a list beside the page on a computer. */}
          <nav className="grid content-start gap-4 px-3 pt-2 lg:flex-1 lg:pt-0">
            {groups.map((group) => (
              <div key={group.title}>
                <p className="label px-1 pb-1.5 text-white/35 lg:px-3">{group.title}</p>
                <ul className="grid grid-cols-4 gap-1.5 lg:grid-cols-1 lg:gap-0.5">
                  {group.links.map(({ href, label, icon: Icon, ...link }) => (
                    <li key={href}>
                      <Link
                        href={href}
                        onClick={() => setOpen(false)}
                        aria-current={active(href) ? "page" : undefined}
                        className="group relative flex h-full flex-col items-center gap-1.5 rounded-xl bg-white/5 px-1 py-3 text-center text-[0.7rem] leading-tight text-white/75 aria-[current=page]:bg-accent aria-[current=page]:font-semibold aria-[current=page]:text-night lg:flex-row lg:gap-3 lg:rounded-lg lg:bg-transparent lg:px-3 lg:py-2 lg:text-start lg:text-sm lg:text-white/65 lg:hover:bg-white/5 lg:hover:text-white lg:aria-[current=page]:bg-white/10 lg:aria-[current=page]:font-normal lg:aria-[current=page]:text-white"
                      >
                        <Icon className="size-5 shrink-0 lg:size-4 lg:group-aria-[current=page]:text-accent" />
                        <span className="lg:flex-1">{label}</span>
                        <Count value={"key" in link ? counts[link.key as string] : 0} className="absolute end-1 top-1 lg:static" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
          <div className="mt-4 grid gap-1 border-t border-white/10 px-3 pt-3 text-sm">
            <a href={storeHref} target="_blank" rel="noopener" className="flex items-center gap-3 rounded-lg px-3 py-2 text-white/65 hover:bg-white/5 hover:text-white">
              <ExternalLink className="size-4" />
              Voir la boutique
            </a>
            <form action={logout}>
              <button type="submit" className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-white/65 hover:bg-white/5 hover:text-white">
                <LogOut className="size-4" />
                <span className="flex-1 truncate text-start">Déconnexion ({user.name})</span>
              </button>
            </form>
          </div>
        </div>
      </aside>

      <nav aria-label="Navigation" className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-white/10 bg-coal pb-[env(safe-area-inset-bottom)] text-white lg:hidden">
        {tabs.map(({ href, label, icon: Icon, ...tab }) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={!open && active(href) ? "page" : undefined} className="relative grid justify-items-center gap-0.5 py-2 text-[0.68rem] text-white/55 aria-[current=page]:text-accent">
            <Icon className="size-5" />
            {label}
            <Count value={"key" in tab ? counts[tab.key as string] : 0} className="absolute top-1 left-1/2 ml-1.5" />
          </Link>
        ))}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="relative grid justify-items-center gap-0.5 py-2 text-[0.68rem] text-white/55 aria-expanded:text-accent">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
          Menu
          <Count value={(counts.requests ?? 0) + (counts.leads ?? 0)} className="absolute top-1 left-1/2 ml-1.5" />
        </button>
      </nav>
    </>
  );
}
