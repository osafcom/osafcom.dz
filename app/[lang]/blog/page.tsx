import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates, pageHref } from "@/lib/routes";
import { getAllPosts } from "@/lib/posts";
import { formatPostDate } from "@/lib/dates";
import { AnimatedSection } from "@/components/landing/AnimatedSection";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.blog.header.title1} ${dict.blog.header.title2} — OSAFCOM`,
    description: dict.blog.header.subtitle,
    alternates: langAlternates("blog"),
  };
}

export default async function BlogPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { blog } = dict;

  const posts = getAllPosts(lang);
  const [featured, ...rest] = posts;

  return (
    <>
      {/* Magazine header */}
      <section className="relative overflow-hidden bg-ink pt-32 pb-16 sm:pt-40 sm:pb-20 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0">
          <div className="absolute top-0 start-[30%] w-[500px] h-[400px] bg-brand-blue/[0.06] rounded-full blur-[120px]" />
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.012)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.012)_1px,transparent_1px)] bg-[size:64px_64px]" />
        </div>

        <div className="relative z-10 max-w-6xl mx-auto">
          <div className="inline-flex items-center gap-2 border border-white/[0.08] rounded-full px-4 py-1.5 mb-6">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">
              {blog.header.badge}
            </span>
          </div>
          <h1 className="tracking-tight leading-[0.95] mb-5">
            <span className="font-extralight text-white/90 text-5xl sm:text-6xl">{blog.header.title1}</span>{" "}
            <span className="font-black text-gradient-brand-rich text-5xl sm:text-6xl">{blog.header.title2}</span>
          </h1>
          <p className="text-lg text-gray-500 max-w-xl leading-relaxed">{blog.header.subtitle}</p>
        </div>
      </section>

      <section className="relative bg-white py-16 sm:py-24 px-6 sm:px-8">
        <div className="max-w-6xl mx-auto">
          {/* Featured post — large horizontal card */}
          {featured && (
            <AnimatedSection className="mb-16">
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-6">
                {blog.featuredLabel}
              </p>
              <Link
                href={pageHref(lang, `blog/${featured.slug}`)}
                className="group grid md:grid-cols-2 gap-0 rounded-3xl overflow-hidden border border-gray-100 hover:border-gray-200 hover:shadow-xl transition-all duration-300 bg-white"
              >
                <div className="relative aspect-[16/10] md:aspect-auto md:min-h-[320px]">
                  <Image
                    src={featured.coverImage}
                    alt={featured.title}
                    fill
                    sizes="(max-width: 768px) 100vw, 50vw"
                    className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
                  />
                </div>
                <div className="p-8 sm:p-10 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center gap-3 mb-5">
                      <span className="text-gray-400 text-xs">{formatPostDate(featured.date, lang)}</span>
                      {featured.isFallback && blog.langChip && (
                        <span className="text-[10px] font-bold bg-gray-100 text-gray-500 rounded px-1.5 py-0.5" dir="ltr">
                          {blog.langChip}
                        </span>
                      )}
                    </div>
                    <h2
                      className="text-2xl sm:text-3xl font-bold text-gray-900 leading-tight mb-4"
                      dir={featured.isFallback ? "ltr" : undefined}
                    >
                      {featured.title}
                    </h2>
                    <p
                      className="text-gray-500 leading-relaxed line-clamp-3"
                      dir={featured.isFallback ? "ltr" : undefined}
                    >
                      {featured.excerpt}
                    </p>
                  </div>
                  <div className="mt-8 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Image
                        src={featured.author.picture}
                        alt={featured.author.name}
                        width={36}
                        height={36}
                        className="rounded-full object-cover w-9 h-9"
                      />
                      <span className="text-sm text-gray-600">
                        {blog.by} {featured.author.name}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand-blue">
                      {blog.readArticle}
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform rtl:rotate-180 rtl:group-hover:-translate-x-1" />
                    </span>
                  </div>
                </div>
              </Link>
            </AnimatedSection>
          )}

          {/* Remaining posts */}
          <div className="grid sm:grid-cols-2 gap-6">
            {rest.map((post, idx) => (
              <AnimatedSection key={post.slug} delay={idx * 0.08}>
                <Link
                  href={pageHref(lang, `blog/${post.slug}`)}
                  className="group block rounded-3xl overflow-hidden border border-gray-100 hover:border-gray-200 hover:shadow-lg transition-all duration-300 bg-white h-full"
                >
                  <div className="relative aspect-[16/9]">
                    <Image
                      src={post.coverImage}
                      alt={post.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 50vw"
                      className="object-cover group-hover:scale-[1.02] transition-transform duration-500"
                    />
                  </div>
                  <div className="p-7">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-gray-400 text-xs">{formatPostDate(post.date, lang)}</span>
                      {post.isFallback && blog.langChip && (
                        <span className="text-[10px] font-bold bg-gray-100 text-gray-500 rounded px-1.5 py-0.5" dir="ltr">
                          {blog.langChip}
                        </span>
                      )}
                    </div>
                    <h3
                      className="text-xl font-bold text-gray-900 leading-snug mb-3"
                      dir={post.isFallback ? "ltr" : undefined}
                    >
                      {post.title}
                    </h3>
                    <p
                      className="text-gray-500 text-sm leading-relaxed line-clamp-3 mb-5"
                      dir={post.isFallback ? "ltr" : undefined}
                    >
                      {post.excerpt}
                    </p>
                    <div className="flex items-center gap-2.5">
                      <Image
                        src={post.author.picture}
                        alt={post.author.name}
                        width={28}
                        height={28}
                        className="rounded-full object-cover w-7 h-7"
                      />
                      <span className="text-xs text-gray-500">
                        {blog.by} {post.author.name}
                      </span>
                    </div>
                  </div>
                </Link>
              </AnimatedSection>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
