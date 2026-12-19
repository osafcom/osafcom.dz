import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { QuoteEditor } from "@/components/admin/quote-editor";
import { Flash, PageHeader } from "@/components/admin/ui";
import { requireUser } from "@/lib/auth";
import { editorState } from "@/lib/documents/editor";
import { getDocument } from "@/lib/documents/store";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Modifier le devis" };

export default async function EditQuote({ params, searchParams }: PageProps<"/admin/devis/[id]/modifier">) {
  await requireUser();
  const quote = await getDocument((await params).id);
  if (!quote || quote.kind !== "quote") notFound();
  if (quote.status !== "draft") redirect(`/admin/devis/${quote.id}`);
  const [initial, store] = await Promise.all([editorState({ quote }), getSettings()]);
  return (
    <>
      <PageHeader title={quote.number} subtitle="Brouillon" />
      <Flash searchParams={searchParams} />
      <QuoteEditor initial={initial} vatExempt={store.vatExempt} />
    </>
  );
}
