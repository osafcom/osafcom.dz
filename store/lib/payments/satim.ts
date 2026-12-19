import "server-only";

// SATIM's CIB / Edahabia gateway: register an amount, send the buyer to SATIM's own page, then ask
// SATIM what happened. The card number never touches this server.

export type SatimConfig = { registerUrl: string; confirmUrl: string; userName: string; password: string; terminalId: string; currency: string };

export function satimConfig(env = process.env): SatimConfig | null {
  const { SATIM_API: registerUrl, SATIM_CONFIRM: confirmUrl, SATIM_USER: userName, SATIM_PASS: password, SATIM_IDTERM: terminalId } = env;
  return registerUrl && confirmUrl && userName && password && terminalId ? { registerUrl, confirmUrl, userName, password, terminalId, currency: env.SATIM_CURRENCY || "012" } : null;
}

export type Outcome = "paid" | "failed" | "cancelled" | "pending";
export type Answer = {
  outcome: Outcome;
  message: string; // SATIM's own words, shown to the buyer
  respCode: string | null;
  approvalCode: string | null;
  pan: string | null;
  rejected: boolean; // SATIM's "your transaction was rejected" case
  raw: unknown;
};

const field = (object: unknown, ...names: string[]): unknown => {
  if (typeof object !== "object" || !object) return undefined;
  const wanted = names.map((n) => n.toLowerCase());
  return Object.entries(object).find(([key]) => wanted.includes(key.toLowerCase()))?.[1];
};
const text = (value: unknown) => (value === undefined || value === null || value === "" ? null : String(value));
const number = (value: unknown) => (text(value) !== null && Number.isFinite(Number(value)) ? Number(value) : null);

/**
 * What SATIM's confirmation means. "Paid" only when SATIM says so for this very order number and
 * amount. Anything unclear stays "pending", to be checked, rather than being called a failure that
 * the buyer might have paid for.
 */
export function readAnswer(raw: unknown, expected: { orderNumber: string; amountCents: number }): Answer {
  const params = field(raw, "params");
  const errorCode = number(field(raw, "ErrorCode"));
  const status = number(field(raw, "OrderStatus"));
  const respCode = text(field(params, "respCode") ?? field(raw, "respCode"));
  const actionCode = number(field(raw, "actionCode"));
  const message = text(field(params, "respCode_desc")) ?? text(field(raw, "actionCodeDescription")) ?? text(field(raw, "ErrorMessage")) ?? "";
  const orderNumber = text(field(raw, "OrderNumber"));
  const amount = number(field(raw, "Amount") ?? field(raw, "depositAmount"));
  const answer = {
    message,
    respCode,
    approvalCode: text(field(raw, "approvalCode")),
    pan: text(field(raw, "Pan")),
    rejected: status === 3 && respCode === "00" && (errorCode ?? 0) === 0,
    raw,
  };
  if (errorCode === 6) return { ...answer, outcome: "failed" }; // unknown to SATIM
  if (errorCode !== null && errorCode !== 0) return { ...answer, outcome: "pending" };
  const approved = status === 2 || (status === null && errorCode === 0 && respCode === "00" && (actionCode === null || actionCode === 0));
  if (approved && (respCode === null || respCode === "00")) {
    const matches = (orderNumber === null || orderNumber === expected.orderNumber) && (amount === null || amount === expected.amountCents);
    return matches ? { ...answer, outcome: "paid" } : { ...answer, outcome: "pending", message: "Le montant ou la référence ne correspondent pas : à vérifier." };
  }
  if (status === 3 || status === 4) return { ...answer, outcome: "cancelled" };
  if (status === 6 || (respCode !== null && respCode !== "00")) return { ...answer, outcome: "failed" };
  return { ...answer, outcome: "pending" };
}

async function post(url: string, body: Record<string, string>): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body),
    signal: AbortSignal.timeout(20_000),
    redirect: "error",
  });
  if (!response.ok) throw new Error(`SATIM HTTP ${response.status}`);
  return response.json();
}

export async function register(
  config: SatimConfig,
  order: { orderNumber: string; amountCents: number; returnUrl: string; lang: "fr" | "ar" | "en"; description: string },
): Promise<{ ok: true; gatewayOrderId: string; formUrl: string } | { ok: false; message: string }> {
  const answer = await post(config.registerUrl, {
    userName: config.userName,
    password: config.password,
    orderNumber: order.orderNumber,
    amount: String(order.amountCents),
    currency: config.currency,
    language: order.lang,
    returnUrl: order.returnUrl,
    failUrl: order.returnUrl,
    description: order.description.slice(0, 500),
    jsonParams: JSON.stringify({ force_terminal_id: config.terminalId, udf1: order.orderNumber }),
  });
  const code = number(field(answer, "errorCode"));
  const gatewayOrderId = text(field(answer, "orderId"));
  const formUrl = text(field(answer, "formUrl"));
  // Plain http is accepted only for a stand-in on this machine.
  const safe = formUrl && (formUrl.startsWith("https://") || /^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(formUrl));
  if ((code === null || code === 0) && gatewayOrderId && safe) return { ok: true, gatewayOrderId, formUrl: formUrl! };
  return { ok: false, message: text(field(answer, "errorMessage")) ?? `SATIM a refusé la demande (${code ?? "réponse inattendue"}).` };
}

export function confirm(config: SatimConfig, gatewayOrderId: string, lang: string): Promise<unknown> {
  return post(config.confirmUrl, { userName: config.userName, password: config.password, orderId: gatewayOrderId, mdOrder: gatewayOrderId, language: lang });
}
