import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { storeUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  // The Hub is private; the public site's own robots.txt is served in front of this one.
  if ((await headers()).get("host")?.startsWith("hub.")) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] }, sitemap: `${storeUrl()}/store-sitemap.xml` };
}
