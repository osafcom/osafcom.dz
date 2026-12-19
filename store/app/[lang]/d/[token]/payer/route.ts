import { redirect } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { requestForDocument } from "@/lib/payments/service";
import { allow, ipFrom } from "@/lib/rate-limit";

/** Where an invoice's payment QR code leads: the payment page for what is still due. */
export async function GET(request: Request, { params }: RouteContext<"/[lang]/d/[token]/payer">) {
  const { lang: raw, token } = await params;
  const lang = isLocale(raw) ? raw : "fr";
  if (!(await allow(`payqr:${ipFrom(request.headers)}`, 30, 600))) return new Response("Too many requests", { status: 429 });
  const payment = await requestForDocument(token);
  redirect(payment ? `/${lang}/payer/${payment.token}` : `/${lang}/d/${token}`);
}
