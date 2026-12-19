import { renderReceipt } from "@/lib/payments/receipt";
import { getPayment } from "@/lib/payments/service";
import { allow, ipFrom } from "@/lib/rate-limit";

/** The receipt of a paid attempt, for whoever holds the payment link. */
export async function GET(request: Request, { params }: RouteContext<"/api/payments/[token]/[number]">) {
  if (!(await allow(`receiptpdf:${ipFrom(request.headers)}`, 30, 600))) return new Response("Too many requests", { status: 429 });
  const { token, number } = await params;
  const found = await getPayment(token);
  const attempt = found?.attempts.find((a) => a.orderNumber === number && a.status === "paid");
  if (!found || !attempt) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(await renderReceipt(found, attempt)), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="recu-${attempt.orderNumber}.pdf"`, "Cache-Control": "private, no-store", "X-Robots-Tag": "noindex" },
  });
}
