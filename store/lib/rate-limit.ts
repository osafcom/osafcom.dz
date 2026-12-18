import "server-only";
import { sql } from "drizzle-orm";
import { headers } from "next/headers";
import { db } from "./db";

/** Counts a hit against `key` and says whether it is still within `limit` per window. */
export async function allow(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const rows = await db.execute<{ count: number }>(sql`
    insert into rate_limits (key, window_start, count) values (${key}, now(), 1)
    on conflict (key) do update set
      count = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                   then 1 else rate_limits.count + 1 end,
      window_start = case when rate_limits.window_start < now() - make_interval(secs => ${windowSeconds})
                          then now() else rate_limits.window_start end
    returning count
  `);
  return Number(rows[0]?.count ?? 1) <= limit;
}

/** The visitor's address as set by the reverse proxy in front of the app. */
export function ipFrom(source: Headers): string {
  return source.get("x-real-ip") ?? source.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

export async function clientIp(): Promise<string> {
  return ipFrom(await headers());
}
