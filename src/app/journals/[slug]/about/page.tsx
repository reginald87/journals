import { notFound } from "next/navigation";
import { JournalCmsPage } from "@/components/journal/JournalCmsPage";
import { getJournalContext } from "@/lib/journal-context";

export default async function AboutPage({
  params,
}: PageProps<"/journals/[slug]/about">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  return (
    <JournalCmsPage
      journal={context.journal}
      basePath={context.basePath}
      slug="about"
      eyebrow="JOURNAL INFORMATION"
      title="About the<br><em>journal.</em>"
      lead="The journal's introduction, readership, editorial approach, and publishing model are managed as separate content in the CMS."
      sectionLeft="01 — ABOUT"
      sectionRight={context.journal.name.toUpperCase()}
      sideLinks={[
        { label: "The journal", href: "#about" },
        { label: "Readership", href: "#readership" },
        { label: "Publishing model", href: "#model" },
        { label: "Editorial office", href: "#contact" },
      ]}
    />
  );
}
