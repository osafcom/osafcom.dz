import "server-only";

export type Attachment = { filename: string; content: Uint8Array };
export type Mail = {
  to: string;
  subject: string;
  /** Paragraphs of plain text; empty ones are dropped. */
  lines: (string | false | null | undefined)[];
  button?: { label: string; url: string };
  replyTo?: string;
  attachments?: Attachment[];
  rtl?: boolean;
};

export const supportEmail = () => process.env.SUPPORT_EMAIL || "support@osafcom.dz";
export const mailFrom = () => process.env.RESEND_FROM_EMAIL || "OSAFCOM <no-reply@osafcom.dz>";
export const mailConfigured = () => !!process.env.RESEND_API_KEY;

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function html({ subject, button, rtl }: Mail, paragraphs: string[]) {
  return `<!doctype html><html dir="${rtl ? "rtl" : "ltr"}"><body style="margin:0;background:#f4f3ef;font-family:-apple-system,Segoe UI,Arial,sans-serif;color:#16161a">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
<div style="background:#0c0c0f;border-radius:14px 14px 0 0;padding:18px 24px;color:#fff;font-weight:800;letter-spacing:.04em">OSAFCOM</div>
<div style="background:#fff;border-radius:0 0 14px 14px;padding:24px">
<h1 style="margin:0 0 16px;font-size:18px">${escape(subject)}</h1>
${paragraphs.map((p) => `<p style="margin:0 0 12px;line-height:1.55">${escape(p).replace(/\n/g, "<br>")}</p>`).join("")}
${button ? `<p style="margin:20px 0"><a href="${escape(button.url)}" style="display:inline-block;background:#f25c12;color:#fff;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:999px">${escape(button.label)}</a></p><p style="font-size:12px;color:#6b6b73;word-break:break-all">${escape(button.url)}</p>` : ""}
</div>
<p style="font-size:12px;color:#6b6b73;text-align:center">SPAS OSAFCOM · Médéa · ${escape(supportEmail())}</p>
</div></body></html>`;
}

/** Sends through Resend from the osafcom.dz domain. Returns why it failed, or null. */
export async function send(mail: Mail): Promise<string | null> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "E-mail non configuré (RESEND_API_KEY absent).";
  const paragraphs = mail.lines.filter((l): l is string => !!l);
  try {
    const response = await fetch(process.env.RESEND_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: mailFrom(),
        to: [mail.to],
        reply_to: mail.replyTo || supportEmail(),
        subject: mail.subject,
        text: [...paragraphs, mail.button ? `${mail.button.label} : ${mail.button.url}` : "", "", `SPAS OSAFCOM · ${supportEmail()}`].join("\n"),
        html: html(mail, paragraphs),
        attachments: mail.attachments?.map((a) => ({ filename: a.filename, content: Buffer.from(a.content).toString("base64") })),
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    return `Resend a répondu ${response.status}${body?.message ? ` : ${body.message}` : ""}`;
  } catch (error) {
    return error instanceof Error ? error.message : "Envoi impossible.";
  }
}

/** A notice to the team. Never fails the caller: a problem is only logged. */
export async function notifyTeam(subject: string, lines: string[], replyTo?: string): Promise<void> {
  if (!mailConfigured()) return;
  const problem = await send({ to: process.env.NOTIFY_TO || supportEmail(), subject, lines, replyTo });
  if (problem) console.error(`Notification not sent: ${problem}`);
}
