import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";

export default async function PoliciesPage({
  params,
}: PageProps<"/journals/[slug]/policies">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug="policies"
      eyebrow="PUBLISHING STANDARDS"
      title="Journal<br><em>policies.</em>"
      lead="Peer review, research ethics, authorship, licensing, data availability, and conflicts of interest are published here after publisher approval."
      sectionLeft="09 — POLICIES"
      sectionRight="EDITOR CONTENT PLACEHOLDERS"
      sideLinks={[
        { label: "Peer review", href: "#peer-review" },
        { label: "Research ethics", href: "#ethics" },
        { label: "Authorship", href: "#authorship" },
        { label: "Licensing", href: "#licensing" },
        { label: "Conflicts of interest", href: "#conflicts" },
      ]}
    />
  );
}
