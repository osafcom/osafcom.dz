import fs from "fs";
import path from "path";
import matter from "gray-matter";
import { remark } from "remark";
import html from "remark-html";
import { defaultLocale, type Locale } from "@/lib/dictionary";

const POSTS_DIR = path.join(process.cwd(), "content/posts");

export interface PostMeta {
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string;
  date: string;
  author: { name: string; picture: string };
  ogImage: { url: string };
  /** True when the requested locale had no translation and the French original is served. */
  isFallback: boolean;
}

export interface Post extends PostMeta {
  contentHtml: string;
}

/** Unique base slugs; files are named `<slug>.<locale>.md`. */
export function getPostSlugs(): string[] {
  const slugs = fs
    .readdirSync(POSTS_DIR)
    .filter((f) => f.endsWith(".md"))
    .map((f) => f.replace(/\.[a-z]{2}\.md$/, ""));
  return [...new Set(slugs)];
}

function resolvePostFile(slug: string, lang: Locale): { filePath: string; isFallback: boolean } | null {
  const localized = path.join(POSTS_DIR, `${slug}.${lang}.md`);
  if (fs.existsSync(localized)) return { filePath: localized, isFallback: false };
  const fallback = path.join(POSTS_DIR, `${slug}.${defaultLocale}.md`);
  if (fs.existsSync(fallback)) return { filePath: fallback, isFallback: lang !== defaultLocale };
  return null;
}

export function getAllPosts(lang: Locale): PostMeta[] {
  return getPostSlugs()
    .flatMap((slug) => {
      const resolved = resolvePostFile(slug, lang);
      if (!resolved) return [];
      const { data } = matter(fs.readFileSync(resolved.filePath, "utf8"));
      return [{ slug, isFallback: resolved.isFallback, ...(data as Omit<PostMeta, "slug" | "isFallback">) }];
    })
    .sort((a, b) => (a.date < b.date ? 1 : -1));
}

export async function getPostBySlug(slug: string, lang: Locale): Promise<Post | null> {
  const resolved = resolvePostFile(slug, lang);
  if (!resolved) return null;

  const { data, content } = matter(fs.readFileSync(resolved.filePath, "utf8"));
  const processed = await remark().use(html).process(content);

  return {
    slug,
    isFallback: resolved.isFallback,
    ...(data as Omit<PostMeta, "slug" | "isFallback">),
    contentHtml: processed.toString(),
  };
}
