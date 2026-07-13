import type { Metadata } from "next";
import { getDictionary, getValidLocale } from "@/lib/dictionary";
import { langAlternates } from "@/lib/routes";
import { LegalDocument } from "@/components/landing/LegalDocument";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  return {
    title: `${dict.terms.header.title} — OSAFCOM`,
    description: dict.terms.fullTextNote,
    alternates: langAlternates("terms"),
  };
}

export default async function TermsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { terms } = dict;

  return (
    <LegalDocument
      header={terms.header}
      tocLabel={terms.tocLabel}
      fullTextNote={terms.fullTextNote}
      intro={terms.intro}
      sections={terms.sections}
    />
  );
}
