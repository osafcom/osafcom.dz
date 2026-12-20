import { requireUser } from "@/lib/auth";
import { renderReception } from "@/lib/documents/reception";
import { isUuid } from "@/lib/forms";

/** The acceptance record to sign on delivery. */
export async function GET(_: Request, { params }: RouteContext<"/admin/marches/[id]/pv">) {
  await requireUser();
  const { id } = await params;
  const pdf = isUuid(id) ? await renderReception(id) : null;
  if (!pdf) return new Response("Aucune commande à réceptionner", { status: 404 });
  return new Response(new Uint8Array(pdf), { headers: { "Content-Type": "application/pdf", "Content-Disposition": 'inline; filename="pv-reception.pdf"', "Cache-Control": "private, no-store" } });
}
