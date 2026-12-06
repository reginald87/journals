import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";
import { getJournalPage } from "@/lib/queries";

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}): Promise<Metadata> {
  const { slug, page: pageSlug } = await params;
  const context = await getJournalContext(slug);
  if (!context) return { title: "Journal" };
  const page = await getJournalPage(context.journal.id, pageSlug);
  if (!page || !page.isVisible) return { title: "Page not found" };
  return { title: `${page.title} · ${context.journal.shortName || context.journal.name}` };
}

export default async function JournalCustomPage({
  params,
}: {
  params: Promise<{ slug: string; page: string }>;
}) {
  const { slug, page: pageSlug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const page = await getJournalPage(context.journal.id, pageSlug);
  if (!page || !page.isVisible) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug={pageSlug}
      eyebrow="JOURNAL INFORMATION"
      title={escapeHtml(page.title)}
      lead={page.excerpt || context.journal.description}
      sectionLeft="01 — JOURNAL PAGE"
      sectionRight="EDITOR APPROVAL REQUIRED"
      sideLinks={[]}
    />
  );
}
