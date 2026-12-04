import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";

export default async function ScopePage({
  params,
}: PageProps<"/journals/[slug]/scope">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug="aims-and-scope"
      eyebrow="WHAT WE PUBLISH"
      title="Aims &amp;<br><em>scope.</em>"
      lead="This page defines the journal's subject areas, scholarly aims, intended readership, and article types. The publisher will supply and approve this content."
      sectionLeft="02 — SCOPE"
      sectionRight="EDITOR CONTENT PLACEHOLDERS"
      sideLinks={[
        { label: "Aims", href: "#aims" },
        { label: "Subject coverage", href: "#topics" },
        { label: "Article types", href: "#articles" },
      ]}
    />
  );
}
