import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n";
import { TERMS } from "@/lib/terms";

export async function generateMetadata({ params }: PageProps<"/[lang]/conditions">): Promise<Metadata> {
  return { title: TERMS[(await params).lang as Locale].title };
}

export default async function TermsPage({ params }: PageProps<"/[lang]/conditions">) {
  const terms = TERMS[(await params).lang as Locale];
  return (
    <article className="wrap max-w-3xl py-8 sm:py-12">
      <h1 className="display d-section">{terms.title}</h1>
      <p className="mt-4 text-white/70">{terms.intro}</p>
      {terms.sections.map((s) => (
        <section key={s.title} className="mt-6">
          <h2 className="font-bold">{s.title}</h2>
          <p className="mt-1.5 leading-relaxed text-white/70">{s.body}</p>
        </section>
      ))}
    </article>
  );
}
