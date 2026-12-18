"use client";

import {
  Banknote,
  CalendarDays,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Rocket,
  Settings,
  ShoppingCart,
  Tags,
  Users,
  UserSquare2,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const groups = [
  {
    title: "Pilotage",
    links: [{ href: "/admin", label: "Tableau de bord", icon: LayoutDashboard }],
  },
  {
    title: "Vente",
    links: [
      { href: "/admin/commandes", label: "Commandes", icon: ShoppingCart, key: "orders" },
      { href: "/admin/produits", label: "Produits", icon: Package },
      { href: "/admin/categories", label: "Catégories", icon: Tags },
      { href: "/admin/finances", label: "Finances", icon: Banknote },
    ],
  },
  {
    title: "Croissance",
    links: [
      { href: "/admin/prospects", label: "Prospects", icon: UserSquare2, key: "leads" },
      { href: "/admin/projets", label: "Projets", icon: Rocket },
      { href: "/admin/marketing", label: "Marketing", icon: CalendarDays },
    ],
  },
  {
    title: "Système",
    links: [
      { href: "/admin/equipe", label: "Équipe", icon: Users },
      { href: "/admin/reglages", label: "Réglages", icon: Settings },
    ],
  },
];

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
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const active = (href: string) => (href === "/admin" ? pathname === href : pathname.startsWith(href));

  return (
    <aside className="no-print bg-coal text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col">
      <div className="flex items-center justify-between px-5 py-4">
        <Link href="/admin" className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/osafcom-wordmark-dark.png" alt="OSAFCOM" className="h-4 w-auto" />
          <span className="label rounded-full border border-accent/50 px-2 py-0.5 text-accent">Hub</span>
        </Link>
        <button type="button" className="p-1 lg:hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">
          {open ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
      <div className={`${open ? "block" : "hidden"} overflow-y-auto pb-4 lg:flex lg:flex-1 lg:flex-col`}>
        <nav className="grid content-start gap-4 px-3 lg:flex-1">
          {groups.map((group) => (
            <div key={group.title}>
              <p className="label px-3 pb-1.5 text-white/35">{group.title}</p>
              <ul className="grid gap-0.5">
                {group.links.map(({ href, label, icon: Icon, ...link }) => {
                  const count = "key" in link ? counts[link.key as string] : 0;
                  return (
                    <li key={href}>
                      <Link href={href} aria-current={active(href) ? "page" : undefined} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-white/65 hover:bg-white/5 hover:text-white aria-[current=page]:bg-white/10 aria-[current=page]:text-white">
                        <Icon className={`size-4 ${active(href) ? "text-accent" : ""}`} />
                        <span className="flex-1">{label}</span>
                        {!!count && <span className="rounded-full bg-accent px-1.5 text-[0.7rem] font-bold text-night">{count}</span>}
                      </Link>
                    </li>
                  );
                })}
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
  );
}
