import { notFound } from "next/navigation";
import { ArticleList } from "@/components/journal/ArticleList";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { getJournalContext } from "@/lib/journal-context";
import { getIssue } from "@/lib/queries";
import { withBase } from "@/lib/site";

export default async function IssuePage({
  params,
}: PageProps<"/journals/[slug]/issues/[issueId]">) {
  const { slug, issueId } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const issue = await getIssue(journal.id, issueId);
  if (!issue) notFound();

  const title = issue.title || `Volume ${issue.volume ?? "—"}, Issue ${issue.number ?? "—"}`;
  const publishedDate = issue.publishedAt
    ? new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(issue.publishedAt)
    : null;

  return (
    <main className="container">
      <PageHero
        eyebrow={`ISSUE · ${issue.year}`}
        title={`${title.replace(/&/g, "&amp;")}<br><em>${publishedDate ?? issue.year}</em>`}
        lead={
          issue.description ||
          `Articles published in ${title}. Issue metadata is managed by the journal editors.`
        }
      />
      <SectionOverline
        left={`ISSUE · ${issue.year}`}
        right={`${issue.articles.length} ARTICLE${issue.articles.length === 1 ? "" : "S"}`}
      />
      <section className="page-body">
        <aside className="side-index">
          <span>ISSUE CONTENTS</span>
          <a href="#articles">Articles</a>
          <a href={withBase(basePath, "current-issue")}>Current issue →</a>
          <a href={withBase(basePath, "archives")}>All issues →</a>
        </aside>
        <article className="body-copy">
          <h2 id="articles">Articles in this issue</h2>
          {(issue as { pdfUrl?: string | null }).pdfUrl ? (
            <p style={{ marginBottom: 24 }}>
              <a className="btn-primary" href={`/api/issues/${issue.id}/file`} target="_blank" rel="noreferrer">Download full issue (PDF)</a>
            </p>
          ) : null}
          <ArticleList articles={issue.articles} basePath={basePath} />
        </article>
      </section>
    </main>
  );
}
