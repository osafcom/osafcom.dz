import type { ReactNode } from "react";

interface LegalSection {
  title: string;
  paragraphs: string[];
}

interface LegalDocumentProps {
  header: { badge: string; title: string; effective: string };
  tocLabel: string;
  fullTextNote: string;
  intro: string;
  sections: LegalSection[];
  /** Optional strip rendered between the header and the full text (e.g. summary tiles). */
  children?: ReactNode;
}

export function LegalDocument({ header, tocLabel, fullTextNote, intro, sections, children }: LegalDocumentProps) {
  return (
    <>
      {/* Compact document header */}
      <section className="relative overflow-hidden bg-ink pt-32 pb-14 sm:pt-40 sm:pb-16 px-6 sm:px-8">
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-brand-gradient z-20" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.012)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.012)_1px,transparent_1px)] bg-[size:64px_64px]" />

        <div className="relative z-10 max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 border border-white/[0.08] rounded-full px-4 py-1.5 mb-6">
            <div className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
            <span className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{header.badge}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight text-white mb-4">{header.title}</h1>
          <div className="h-[2px] w-16 bg-brand-gradient rounded-full mb-5" />
          <p className="text-gray-500 text-sm">{header.effective}</p>
        </div>
      </section>

      <section className="relative bg-white py-16 sm:py-20 px-6 sm:px-8">
        <div className="max-w-4xl mx-auto">
          {children}

          {fullTextNote && (
            <div className="rounded-xl bg-gray-50 border border-gray-100 px-5 py-4 mb-10">
              <p className="text-sm text-gray-500 leading-relaxed">{fullTextNote}</p>
            </div>
          )}

          {/* The document body keeps its original language (FR or EN), so it is
              always laid out LTR — even when the surrounding UI is Arabic/RTL. */}
          <div className="grid lg:grid-cols-[230px_1fr] gap-12 lg:gap-16 items-start" dir="ltr">
            <aside className="hidden lg:block sticky top-28">
              <p className="text-gray-400 text-xs font-semibold uppercase tracking-wider mb-4">{tocLabel}</p>
              <ol className="space-y-2.5">
                {sections.map((section, idx) => (
                  <li key={section.title}>
                    <a
                      href={`#s-${idx}`}
                      className="flex items-baseline gap-2.5 text-sm text-gray-500 hover:text-gray-900 transition-colors leading-snug"
                    >
                      <span className="text-gray-300 tabular-nums text-xs" dir="ltr">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {section.title}
                    </a>
                  </li>
                ))}
              </ol>
            </aside>

            <div>
              {intro && <p className="text-gray-600 leading-relaxed mb-12">{intro}</p>}

              <div className="space-y-12">
                {sections.map((section, idx) => (
                  <div key={section.title} id={`s-${idx}`} className="scroll-mt-28">
                    <h2 className="flex items-baseline gap-3 text-xl font-bold text-gray-900 mb-4">
                      <span className="text-gray-300 font-black tabular-nums" dir="ltr">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      {section.title}
                    </h2>
                    <div className="space-y-3">
                      {section.paragraphs.map((paragraph) => (
                        <p key={paragraph} className="text-gray-600 leading-relaxed">
                          {paragraph}
                        </p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
