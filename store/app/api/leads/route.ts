import { after } from "next/server";
import { z } from "zod";
import { createLead, notifyNewLead } from "@/lib/leads";
import { pushTeam } from "@/lib/push";
import { allow, ipFrom } from "@/lib/rate-limit";

// Receives the contact form of the static website (osafcom.dz).
const allowedOrigins = () =>
  (process.env.LEAD_ORIGINS || "https://osafcom.dz,https://www.osafcom.dz").split(",").map((o) => o.trim());

function cors(request: Request): Record<string, string> {
  const origin = request.headers.get("origin") ?? "";
  return allowedOrigins().includes(origin)
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "Content-Type", Vary: "Origin" }
    : {};
}

const body = z.object({
  name: z.string(),
  email: z.string().default(""),
  phone: z.string().default(""),
  company: z.string().default(""),
  message: z.string().default(""),
  needs: z.array(z.string()).default([]),
  lang: z.string().default("fr"),
  website: z.string().default(""),
});

export function OPTIONS(request: Request) {
  return new Response(null, { status: 204, headers: cors(request) });
}

export async function POST(request: Request) {
  const headers = cors(request);
  const reply = (status: number, ok: boolean) => Response.json({ ok }, { status, headers });

  if (!(await allow(`lead:${ipFrom(request.headers)}`, 6, 600))) return reply(429, false);
  if (Number(request.headers.get("content-length") ?? 0) > 20_000) return reply(413, false);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(400, false);
  if (parsed.data.website) return reply(200, true); // honeypot: pretend it worked

  const { lang, needs, ...fields } = parsed.data;
  const lead = await createLead({ ...fields, needs: needs.slice(0, 12), locale: lang.slice(0, 5), type: "contact", source: "website" });
  if (!lead) return reply(400, false);
  after(() => Promise.all([notifyNewLead(lead), pushTeam("Nouveau message du site", `${lead.name} · ${lead.message.slice(0, 80)}`, `/admin/prospects/${lead.id}`)]));
  return reply(200, true);
}
