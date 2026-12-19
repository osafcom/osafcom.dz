import { renderPdf } from "@/lib/documents/pdf";
import { getDocumentByToken } from "@/lib/documents/store";
import { allow, ipFrom } from "@/lib/rate-limit";

/** The signed document as a PDF. Anyone with the link (printed as a QR code) may read it. */
export async function GET(request: Request, { params }: RouteContext<"/api/d/[token]/pdf">) {
  if (!(await allow(`pdf:${ipFrom(request.headers)}`, 60, 600))) return new Response("Too many requests", { status: 429 });
  const doc = await getDocumentByToken((await params).token);
  if (!doc || doc.status === "draft") return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await renderPdf(doc)), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${doc.number}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
