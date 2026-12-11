import { notFound } from "next/navigation";
import { ArticleList } from "@/components/journal/ArticleList";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { getJournalContext } from "@/lib/journal-context";
import { getCurrentIssue } from "@/lib/queries";
import { withBase } from "@/lib/site";

function issueName(issue: {
  title: string;
  volume: number | null;
  number: number | null;
  year: number;
}) {
  if (issue.title) return issue.title;
  const volume = issue.volume ? `Volume ${issue.volume}` : null;
  const number = issue.number ? `Issue ${issue.number}` : null;
  return [volume, number].filter(Boolean).join(", ") || `${issue.year}`;
}

export default async function CurrentIssuePage({
  params,
}: PageProps<"/journals/[slug]/current-issue">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const issue = await getCurrentIssue(journal.id);
  const publishedDate = issue?.publishedAt
    ? new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(
        issue.publishedAt,
      )
    : null;

  return (
    <main className="container">
      <PageHero
        eyebrow="NEWEST RESEARCH"
        title="Current<br><em>issue.</em>"
        lead="Browse the newest published issue and its articles. Issue data is entered and published by journal editors."
      />
      <SectionOverline
        left="07 — CURRENT ISSUE"
        right={issue ? "PUBLISHED" : "EDITORIAL CONTENT PENDING"}
      />
      <section className="page-body">
        <aside className="side-index">
          <span>ISSUE CONTENTS</span>
          <a href="#details">Issue details</a>
          <a href="#articles">Articles</a>
          <a href={withBase(basePath, "archives")}>Past issues →</a>
        </aside>
        <article className="body-copy">
          <h2 id="details">Issue details</h2>
          {issue ? (
            <>
              <div className="issue-heading">
                <h2>{issueName(issue)}</h2>
                <div className="issue-facts">
                  <span>{issue.year}</span>
                  {issue.volume ? <span>VOL. {issue.volume}</span> : null}
                  {issue.number ? <span>NO. {issue.number}</span> : null}
                  {publishedDate ? <span>{publishedDate.toUpperCase()}</span> : null}
                </div>
              </div>
              {issue.description ? (
                <p className="large-copy">{issue.description}</p>
              ) : null}
            </>
          ) : (
            <>
              <p className="large-copy">
                Volume, issue number, year, publication date, cover artwork, and
                the editor&apos;s introduction will appear here when an issue is
                published.
              </p>
              <div className="editor-placeholder">
                No current issue published. The editorial office will create and publish an issue.
                IN THE CMS
              </div>
            </>
          )}

          <h2 id="articles">Articles in this issue</h2>
          {issue && (issue as { pdfUrl?: string | null }).pdfUrl ? (
            <p style={{ marginBottom: 24 }}>
              <a className="btn-primary" href={`/api/issues/${issue.id}/file`} target="_blank" rel="noreferrer">Download full issue (PDF)</a>
            </p>
          ) : null}
          {issue ? (
            <ArticleList articles={issue.articles} basePath={basePath} />
          ) : (
            <p>
              Published article titles, authors, abstracts, keywords, DOI, and
              full-text links will be listed here.
            </p>
          )}

          <p style={{ marginTop: 28 }}>
            <a className="arrow-link" href={withBase(basePath, "archives")}>
              Browse the issue archive <span>→</span>
            </a>
          </p>
        </article>
      </section>
    </main>
  );
}
