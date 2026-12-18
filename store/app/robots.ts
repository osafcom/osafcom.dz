import type { MetadataRoute } from "next";
import { storeUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api"] },
    sitemap: `${storeUrl()}/sitemap.xml`,
  };
}
