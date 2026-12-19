import "server-only";
import { formatDZD } from "../money";
import { notifyTeam, send } from "../mail";
import { pushTeam } from "../push";
import { allow } from "../rate-limit";
import { renderReceipt } from "./receipt";
import type { getPayment, PaymentAttempt } from "./service";

/** Once a payment is recorded: the team is told, and the buyer gets the receipt. */
export async function announcePayment(payment: NonNullable<Awaited<ReturnType<typeof getPayment>>>, attempt: PaymentAttempt) {
  const title = `Paiement reçu : ${formatDZD(attempt.amountCents)}`;
  const body = `${payment.reference} · ${payment.order.company || payment.order.customerName}`;
  await Promise.all([
    pushTeam(title, body, `/admin/commandes/${payment.order.id}`),
    notifyTeam(title, [body, `Autorisation ${attempt.approvalCode ?? "—"} · transaction ${attempt.gatewayOrderId}`]),
  ]);
  if (attempt.email && (await allow(`mail:${attempt.email.toLowerCase()}`, 3, 3600))) {
    const problem = await send({
      to: attempt.email,
      subject: `Reçu de paiement ${attempt.orderNumber} · ${payment.reference}`,
      lines: ["Bonjour,", `Nous confirmons votre paiement de ${formatDZD(attempt.amountCents)}. Le reçu est joint.`],
      attachments: [{ filename: `recu-${attempt.orderNumber}.pdf`, content: await renderReceipt(payment, attempt) }],
    });
    if (problem) console.error(`Receipt not sent: ${problem}`);
  }
}
