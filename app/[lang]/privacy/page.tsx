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
    title: `${dict.privacy.header.title} — OSAFCOM`,
    description: dict.privacy.summary[0]?.body,
    alternates: langAlternates("privacy"),
  };
}

export default async function PrivacyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: rawLang } = await params;
  const lang = getValidLocale(rawLang);
  const dict = await getDictionary(lang);
  const { privacy } = dict;

  return (
    <LegalDocument
      header={privacy.header}
      tocLabel={privacy.tocLabel}
      fullTextNote={privacy.fullTextNote}
      intro={privacy.intro}
      sections={privacy.sections}
    >
      <div className="mb-14">
        <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-5">
          {privacy.summaryLabel}
        </p>
        <div className="grid sm:grid-cols-2 gap-4">
          {privacy.summary.map((item) => (
            <div key={item.title} className="rounded-2xl bg-mist border border-gray-100 p-6">
              <h3 className="font-bold text-gray-900 text-sm mb-2">{item.title}</h3>
              <p className="text-gray-500 text-sm leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </div>
    </LegalDocument>
  );
}
