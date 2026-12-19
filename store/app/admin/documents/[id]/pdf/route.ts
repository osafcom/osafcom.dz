import { requireUser } from "@/lib/auth";
import { renderPdf } from "@/lib/documents/pdf";
import { getDocument } from "@/lib/documents/store";

/** The team's copy of any document, drafts included. */
export async function GET(_: Request, { params }: RouteContext<"/admin/documents/[id]/pdf">) {
  await requireUser();
  const doc = await getDocument((await params).id);
  if (!doc) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await renderPdf(doc)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${doc.number}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
