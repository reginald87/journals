import { notFound } from "next/navigation";
import { PageHero, SectionOverline } from "@/components/journal/PageHero";
import { getJournalContext } from "@/lib/journal-context";
import { getIssueList } from "@/lib/queries";
import { withBase } from "@/lib/site";

function issueLabel(issue: {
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

export default async function ArchivesPage({
  params,
}: PageProps<"/journals/[slug]/archives">) {
  const { slug } = await params;
  const context = await getJournalContext(slug);
  if (!context) notFound();

  const { journal, basePath } = context;
  const issues = await getIssueList(journal.id);

  return (
    <main className="container">
      <PageHero
        eyebrow="JOURNAL ARCHIVE"
        title="Research,<br><em>by issue.</em>"
        lead="Browse published issues by year and volume. Each issue can include its own cover, editorial introduction, articles, and downloadable files."
      />
      <SectionOverline
        left="08 — ARCHIVES"
        right={issues.length ? `${issues.length} PUBLISHED ISSUE${issues.length === 1 ? "" : "S"}` : "EDITORIAL CONTENT PENDING"}
      />
      <section className="page-body">
        <aside className="side-index">
          <span>ARCHIVE TOOLS</span>
          <a href="#browse">Browse issues</a>
          <a href={withBase(basePath, "current-issue")}>Current issue →</a>
        </aside>
        <article className="body-copy">
          <h2 id="browse">Published issues</h2>
          {issues.length ? (
            <ol className="archive-list">
              {issues.map((issue) => (
                <li className="archive-item" key={issue.id}>
                  <span className="archive-year">{issue.year}</span>
                  <div>
                    <h3>
                      <a href={withBase(basePath, `issues/${issue.id}`)}>
                        {issueLabel(issue)}
                      </a>
                    </h3>
                    <p>
                      {issue.publishedAt
                        ? new Intl.DateTimeFormat("en", {
                            dateStyle: "long",
                          }).format(issue.publishedAt)
                        : "Publication date to be confirmed"}
                    </p>
                  </div>
                  <span className="archive-count">
                    {issue._count.articles} ARTICLE
                    {issue._count.articles === 1 ? "" : "S"}
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <>
              <p>Issues will appear here after editors publish them from the journal CMS.</p>
              <div className="editor-placeholder">
                No published issues yet. The archive will populate from published articles.
                ISSUE RECORDS
              </div>
            </>
          )}
        </article>
      </section>
    </main>
  );
}
