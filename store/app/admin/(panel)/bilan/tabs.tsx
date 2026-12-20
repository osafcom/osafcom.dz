import Link from "next/link";

const TABS = [
  ["/admin/bilan", "États de l’exercice"],
  ["/admin/bilan/historique", "Historique & audit"],
] as const;

export function AccountsTabs({ current }: { current: (typeof TABS)[number][0] }) {
  return (
    <nav aria-label="Comptes" className="no-print mb-5 grid grid-cols-2 gap-1 rounded-2xl border border-black/10 bg-white p-1 sm:inline-grid">
      {TABS.map(([href, label]) => (
        <Link key={href} href={href} aria-current={current === href ? "page" : undefined} className="flex min-h-11 items-center justify-center rounded-xl px-4 text-center text-sm font-semibold text-black/60 hover:bg-black/5 aria-[current=page]:bg-coal aria-[current=page]:text-white">
          {label}
        </Link>
      ))}
    </nav>
  );
}
