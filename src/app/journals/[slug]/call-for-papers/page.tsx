import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";

export default async function CallForPapersPage({
  params,
}: PageProps<"/journals/[slug]/call-for-papers">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug="call-for-papers"
      eyebrow="OPEN CALL"
      title="Call for<br><em>papers.</em>"
      lead="Current calls, thematic collections, deadlines, and submission instructions are managed by the journal's editorial team."
      sectionLeft="05 — CALL FOR PAPERS"
      sectionRight="EDITOR CONTENT PLACEHOLDERS"
      sideLinks={[
        { label: "Current call", href: "#call" },
        { label: "Topics", href: "#topics" },
        { label: "How to submit", href: "#submit" },
      ]}
    />
  );
}
