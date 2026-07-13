import type { MetadataRoute } from "next";
import { locales } from "@/lib/dictionary";
import { homeHref, pageHref, SITE_URL } from "@/lib/routes";
import { getPostSlugs } from "@/lib/posts";

const STATIC_SLUGS = ["about", "boutech", "services", "contact", "blog", "privacy", "terms"];

export default function sitemap(): MetadataRoute.Sitemap {
  const slugs = ["", ...STATIC_SLUGS, ...getPostSlugs().map((s) => `blog/${s}`)];

  return slugs.flatMap((slug) =>
    locales.map((lang) => ({
      url: `${SITE_URL}${slug ? pageHref(lang, slug) : homeHref(lang)}`,
      lastModified: new Date(),
      changeFrequency: slug.startsWith("blog/") ? ("yearly" as const) : ("monthly" as const),
      priority: slug === "" ? 1 : 0.7,
    })),
  );
}
