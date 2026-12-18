"use client";

import { Home, LayoutGrid, PackageSearch, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Locale } from "@/lib/i18n/config";
import { useCart } from "./cart";

export function TabBar({ lang, t }: { lang: Locale; t: { home: string; shop: string; track: string; cart: string } }) {
  const pathname = usePathname();
  const { count } = useCart();
  const tabs = [
    { href: `/${lang}`, label: t.home, icon: Home },
    { href: `/${lang}/boutique`, label: t.shop, icon: LayoutGrid },
    { href: `/${lang}/panier`, label: t.cart, icon: ShoppingBag, badge: count },
    { href: `/${lang}/suivi`, label: t.track, icon: PackageSearch },
  ];
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-white/10 bg-night/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {tabs.map(({ href, label, icon: Icon, badge }) => {
        const active = href === `/${lang}` ? pathname === href : pathname.startsWith(href);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex flex-col items-center gap-1 py-2.5 text-[0.68rem] ${active ? "text-accent" : "text-white/55"}`}>
            <span className="relative">
              <Icon className="size-5" />
              {!!badge && <span className="absolute -end-2 -top-1.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[0.6rem] font-bold text-night">{badge}</span>}
            </span>
            <span className="max-w-full truncate px-1">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
