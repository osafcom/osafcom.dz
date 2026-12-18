import { count, eq } from "drizzle-orm";
import { Sidebar } from "@/components/admin/sidebar";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { leads, orders } from "@/lib/db/schema";
import { storeUrl } from "@/lib/site";
import { logout } from "../actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [[newOrders], [newLeads]] = await Promise.all([
    db.select({ n: count() }).from(orders).where(eq(orders.status, "new")),
    db.select({ n: count() }).from(leads).where(eq(leads.status, "new")),
  ]);
  return (
    <div className="lg:flex">
      <Sidebar user={user} counts={{ orders: newOrders.n, leads: newLeads.n }} storeHref={storeUrl()} logout={logout} />
      {/* Room for the phone tab bar below. */}
      <main className="min-w-0 flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 sm:pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:p-8">{children}</main>
    </div>
  );
}
