import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { purchases } from "@/lib/db/schema";
import { isUuid } from "@/lib/forms";
import { readAttachment } from "@/lib/media";

/** A supplier invoice's scan, for the team only. */
export async function GET(_: Request, { params }: RouteContext<"/admin/achats/[id]/piece">) {
  await requireUser();
  const { id } = await params;
  const [p] = isUuid(id) ? await db.select().from(purchases).where(eq(purchases.id, id)) : [];
  const file = p?.attachment ? await readAttachment(p.attachment) : null;
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(p!.attachmentName || "facture.pdf")}`, "Cache-Control": "private, no-store" },
  });
}
