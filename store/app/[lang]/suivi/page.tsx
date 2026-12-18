import type { Metadata } from "next";
import { TrackForm } from "@/components/store/track-form";
import { getDictionary, type Locale } from "@/lib/i18n";

export async function generateMetadata({ params }: PageProps<"/[lang]/suivi">): Promise<Metadata> {
  const lang = (await params).lang as Locale;
  return { title: getDictionary(lang).track.title };
}

export default async function TrackPage({ params, searchParams }: PageProps<"/[lang]/suivi">) {
  const lang = (await params).lang as Locale;
  const t = getDictionary(lang).track;
  const ref = String((await searchParams).ref ?? "").slice(0, 20);
  return (
    <div className="wrap max-w-4xl py-8 sm:py-12">
      <h1 className="display d-page mb-8">{t.title}</h1>
      <TrackForm lang={lang} t={t} initialReference={ref} />
    </div>
  );
}
