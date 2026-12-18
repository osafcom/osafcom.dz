import "server-only";

/** Sends a plain-text notice to the team through Resend. Does nothing without RESEND_API_KEY. */
export async function notifyTeam(subject: string, lines: string[], replyTo?: string): Promise<void> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || "OSAFCOM <no-reply@osafcom.dz>",
        to: [process.env.NOTIFY_TO || "contact@osafcom.dz"],
        reply_to: replyTo || undefined,
        subject,
        text: lines.filter(Boolean).join("\n"),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) console.error(`Resend answered ${response.status}`);
  } catch (error) {
    console.error("Notification not sent:", error instanceof Error ? error.message : error);
  }
}
