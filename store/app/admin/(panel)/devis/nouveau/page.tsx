import type { Metadata } from "next";
import { QuoteEditor } from "@/components/admin/quote-editor";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { editorState } from "@/lib/documents/editor";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Nouveau devis" };

export default async function NewQuote({ searchParams }: PageProps<"/admin/devis/nouveau">) {
  await requireUser();
  const search = await searchParams;
  const param = (key: string) => (typeof search[key] === "string" ? (search[key] as string) : undefined);
  const [initial, store] = await Promise.all([editorState({ request: param("demande"), client: param("client"), copy: param("copie") }), getSettings()]);
  return (
    <>
      <PageHeader title="Nouveau devis" subtitle="Prix hors taxes ; la TVA et le total sont calculés." />
      <Flash searchParams={searchParams} />
      <QuoteEditor initial={initial} vatExempt={store.vatExempt} />
    </>
  );
}
