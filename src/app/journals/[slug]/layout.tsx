import type { CSSProperties } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JournalFooter } from "@/components/journal/JournalFooter";
import { JournalHeader } from "@/components/journal/JournalHeader";
import { ScrollReveal } from "@/components/journal/ScrollReveal";
import { readableAccent, readableInk } from "@/lib/color";
import { getJournalContext } from "@/lib/journal-context";
import { getCurrentIssue } from "@/lib/queries";
import "../journal.css";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const context = await getJournalContext(slug);

  if (!context) {
    return { title: "Journal not found" };
  }

  return {
    title: {
      default: context.journal.name,
      template: `%s � ${context.journal.name}`,
    },
    description:
      context.journal.description ||
      context.journal.tagline ||
      "A scholarly journal published by Integris Scholarly Publications Limited.",
    alternates: {
      canonical: `/journals/${context.journal.slug}`,
    },
    openGraph: {
      title: context.journal.name,
      description:
        context.journal.description ||
        context.journal.tagline ||
        "A scholarly journal published by Integris Scholarly Publications Limited.",
      url: `/journals/${context.journal.slug}`,
      siteName: context.journal.publisher.name,
      type: "website",
    },
    twitter: {
      card: "summary",
      title: context.journal.name,
      description:
        context.journal.description ||
        context.journal.tagline ||
        "A scholarly journal published by Integris Scholarly Publications Limited.",
    },
  };
}

export default async function JournalLayout({
  children,
  params,
}: LayoutProps<"/journals/[slug]">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);

  if (!context) {
    notFound();
  }

  const { journal, basePath } = context;
  const currentIssue = await getCurrentIssue(journal.id);
  const issueLabel = currentIssue
    ? `VOL. ${currentIssue.volume ?? "—"} / NO. ${currentIssue.number ?? "—"} · ${currentIssue.year}`
    : null;

  const style = {
    "--journal-accent": journal.accentColor,
    "--journal-background": journal.backgroundColor,
    "--on-brand": readableInk(journal.backgroundColor),
    "--on-accent": readableInk(journal.accentColor),
    "--brand-arrow": readableAccent(
      journal.backgroundColor,
      journal.accentColor,
    ),
  } as CSSProperties;

  return (
    <div className="journal-site" style={style}>
      <JournalHeader
        journal={journal}
        basePath={basePath}
        issueLabel={issueLabel}
      />
      <ScrollReveal />
      {children}
      <JournalFooter journal={journal} basePath={basePath} />
    </div>
  );
}
