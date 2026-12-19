import { eq } from "drizzle-orm";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { leads } from "@/lib/db/schema";
import { isUuid } from "@/lib/forms";
import { readAttachment } from "@/lib/media";

/** The specification file a client attached to a request. Team only, always as a download. */
export async function GET(_: Request, { params }: RouteContext<"/admin/prospects/[id]/piece">) {
  await requireUser();
  const { id } = await params;
  const [lead] = isUuid(id) ? await db.select().from(leads).where(eq(leads.id, id)) : [];
  const file = lead?.attachment ? await readAttachment(lead.attachment) : null;
  if (!file) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(lead.attachmentName || "cahier-des-charges.pdf")}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
