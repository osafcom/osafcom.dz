import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates, pageHref } from "@/lib/routes";
import { getAllPosts, getPostBySlug, getPostSlugs } from "@/lib/posts";
import { formatPostDate } from "@/lib/dates";
import { AnimatedSection } from "@/components/landing/AnimatedSection";

export function generateStaticParams() {
  return getPostSlugs().map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang: rawLang, slug } = await params;
  const post = await getPostBySlug(slug, getValidLocale(rawLang));
  if (!post) return {};
  return {
    title: `${post.title} — OSAFCOM`,
    description: post.excerpt,
    openGraph: { images: [post.ogImage.url] },
    alternates: langAlternates(`blog/${slug}`),
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: rawLang, slug } = await params;
  const lang = getValidLocale(rawLang);
  const [dict, post] = await Promise.all([getDictionary(lang), getPostBySlug(slug, lang)]);
  if (!post) notFound();
  const { blog } = dict;

  const otherPosts = getAllPosts(lang)
    .filter((p) => p.slug !== slug)
    .slice(0, 2);

  return (
    <>
      {/* Article header — dark, byline-driven */}
      <section className="relative overflow-hidden bg-ink pt-32 pb-14 sm:pt-40 sm:pb-16 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.012)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.012)_1px,transparent_1px)] bg-[size:64px_64px]" />

        <div className="relative z-10 max-w-3xl mx-auto">
          <Link
            href={pageHref(lang, "blog")}
            className="inline-flex items-center gap-2 text-gray-500 hover:text-white text-sm transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            {blog.backToBlog}
          </Link>

          <h1
            className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-white leading-[1.1] mb-6"
            dir={post.isFallback ? "ltr" : undefined}
          >
            {post.title}
          </h1>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-3">
              <Image
                src={post.author.picture}
                alt={post.author.name}
                width={40}
                height={40}
                className="rounded-full object-cover w-10 h-10 border border-white/10"
              />
              <div>
                <p className="text-white/80 text-sm font-medium">
                  {blog.by} {post.author.name}
                </p>
                <p className="text-gray-500 text-xs">{formatPostDate(post.date, lang)}</p>
              </div>
            </div>
            {post.isFallback && blog.langChip && (
              <span className="text-[10px] font-bold bg-white/10 text-gray-400 rounded px-1.5 py-0.5" dir="ltr">
                {blog.langChip}
              </span>
            )}
          </div>
        </div>
      </section>

      <article className="relative bg-white py-14 sm:py-20 px-6 sm:px-8">
        <div className="max-w-3xl mx-auto">
          <div className="relative aspect-[16/9] rounded-3xl overflow-hidden mb-12 border border-gray-100">
            <Image
              src={post.coverImage}
              alt={post.title}
              fill
              priority
              sizes="(max-width: 768px) 100vw, 768px"
              className="object-cover"
            />
          </div>

          {post.isFallback && blog.langNote && <p className="text-gray-400 text-sm mb-8">{blog.langNote}</p>}

          {/* Direction follows the post's own language: translated posts inherit
              the page direction, French fallbacks are forced LTR. */}
          <div
            className="prose-article"
            dir={post.isFallback ? "ltr" : undefined}
            dangerouslySetInnerHTML={{ __html: post.contentHtml }}
          />
        </div>

        {otherPosts.length > 0 && (
          <AnimatedSection className="max-w-3xl mx-auto mt-20 pt-12 border-t border-gray-100">
            <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-6">
              {blog.moreArticles}
            </p>
            <div className="grid sm:grid-cols-2 gap-5">
              {otherPosts.map((other) => (
                <Link
                  key={other.slug}
                  href={pageHref(lang, `blog/${other.slug}`)}
                  className="group flex gap-4 items-center rounded-2xl border border-gray-100 hover:border-gray-200 hover:shadow-md transition-all duration-300 p-4"
                >
                  <div className="relative w-20 h-20 rounded-xl overflow-hidden flex-shrink-0">
                    <Image src={other.coverImage} alt={other.title} fill sizes="80px" className="object-cover" />
                  </div>
                  <div>
                    <h3
                      className="text-sm font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-brand-blue transition-colors"
                      dir={other.isFallback ? "ltr" : undefined}
                    >
                      {other.title}
                    </h3>
                    <p className="text-gray-400 text-xs mt-1.5">{formatPostDate(other.date, lang)}</p>
                  </div>
                </Link>
              ))}
            </div>
          </AnimatedSection>
        )}
      </article>
    </>
  );
}
