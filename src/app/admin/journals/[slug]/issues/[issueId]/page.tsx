import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireJournalAccess } from "@/lib/admin";
import { assignArticleToIssue, deleteIssue, updateIssue } from "@/lib/content-actions";
import { RichTextField } from "@/components/admin/RichTextField";
import { db } from "@/lib/db";
import { isScheduledPublication } from "@/lib/publishing";
import { mediaHref } from "@/lib/media";

export const metadata: Metadata = {
  title: "Edit issue",
};

function dateInput(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

function issueLabel(issue: {
  title: string;
  volume: number | null;
  number: number | null;
  year: number;
}) {
  if (issue.title) return issue.title;
  const volume = issue.volume ? `Vol. ${issue.volume}` : null;
  const number = issue.number ? `No. ${issue.number}` : null;
  return [volume, number, issue.year].filter(Boolean).join(" · ");
}

export default async function EditIssuePage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/issues/[issueId]">) {
  const { slug, issueId } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const [issue, availableArticles] = await Promise.all([
    db.issue.findFirst({
      where: { id: issueId, journalId: journal.id },
      include: {
        articles: {
          orderBy: [{ startPage: "asc" }, { title: "asc" }],
          select: {
            id: true,
            title: true,
            status: true,
            publishedAt: true,
            startPage: true,
            endPage: true,
          },
        },
      },
    }),
    db.article.findMany({
      where: {
        journalId: journal.id,
        OR: [{ issueId: null }, { issueId: { not: issueId } }],
      },
      orderBy: [{ publishedAt: "desc" }, { title: "asc" }],
      select: {
        id: true,
        title: true,
        status: true,
        issue: {
          select: { title: true, volume: true, number: true, year: true },
        },
      },
    }),
  ]);

  if (!issue) notFound();

  return (
    <>
      {query.saved ? (
        <div className="admin-flash success" role="status">
          Issue saved.
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <form className="admin-card" action={updateIssue}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <input type="hidden" name="issueId" value={issue.id} />
        <h2>Issue details</h2>
        <p>
          Published issues appear in the archive. The current issue is the first
          published issue flagged as current, otherwise the newest published
          issue.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="year">Year</label>
            <input
              id="year"
              name="year"
              type="number"
              defaultValue={issue.year}
              required
            />
          </div>
          <div className="admin-field">
            <label htmlFor="title">Issue title</label>
            <input id="title" name="title" defaultValue={issue.title} />
          </div>
          <div className="admin-field">
            <label htmlFor="volume">Volume</label>
            <input
              id="volume"
              name="volume"
              type="number"
              defaultValue={issue.volume ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="number">Issue number</label>
            <input
              id="number"
              name="number"
              type="number"
              defaultValue={issue.number ?? ""}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="publishedAt">Publication date</label>
            <input
              id="publishedAt"
              name="publishedAt"
              type="date"
              defaultValue={dateInput(issue.publishedAt)}
            />
            <span className="hint">Blank keeps this issue out of the archive.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="issueSlug">Slug</label>
            <input
              id="issueSlug"
              name="issueSlug"
              defaultValue={issue.slug ?? ""}
            />
          </div>
          <div className="admin-field full">
            <RichTextField
              name="description"
              label="Issue description"
              rows={5}
              defaultValue={issue.description}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="coverFile">Cover image</label>
            <input
              id="coverFile"
              name="coverFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Portrait cover, 1200 × 1600 px (3:4) recommended, up to 8 MB.
            </span>
            {issue.coverUrl ? (
              <div className="admin-media-preview">
                <img src={mediaHref(issue.coverUrl) ?? ""} alt="" />
                <label className="admin-check">
                  <input type="checkbox" name="removeCover" /> Remove current cover
                </label>
              </div>
            ) : null}
          </div>
          <div className="admin-field">
            <label htmlFor="pdfFile">Issue PDF (full issue)</label>
            <input id="pdfFile" name="pdfFile" type="file" accept="application/pdf" />
            <span className="admin-hint">Upload a full-issue PDF for visitors to download.</span>
            {(issue as { pdfUrl?: string | null }).pdfUrl ? (
              <div className="admin-media-preview">
                <a className="admin-link" href={mediaHref((issue as { pdfUrl?: string | null }).pdfUrl) ?? "#"} target="_blank" rel="noreferrer">Current issue PDF</a>
                <label className="admin-check">
                  <input type="checkbox" name="removePdf" /> Remove current issue PDF
                </label>
              </div>
            ) : null}
          </div>
          <div className="admin-field">
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="isCurrent"
                defaultChecked={issue.isCurrent}
              />
              <span>Set as the journal&apos;s current issue</span>
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save issue
          </button>
          <button
            className="admin-button danger"
            type="submit"
            formAction={deleteIssue}
          >
            Delete issue
          </button>
          <span className="admin-hint">
            Deleting an issue leaves its articles in the journal without an
            issue assignment.
          </span>
        </div>
      </form>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Articles in this issue</h2>
          <span>
            {issue.articles.length} article
            {issue.articles.length === 1 ? "" : "s"}
          </span>
        </div>
        {issue.articles.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Pages</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {issue.articles.map((article) => {
                const scheduled =
                  article.status === "PUBLISHED" &&
                  isScheduledPublication(article.publishedAt);
                return (
                  <tr key={article.id}>
                    <td>
                      <span className="admin-table-main">{article.title}</span>
                    </td>
                    <td>
                      {article.startPage
                        ? `${article.startPage}${article.endPage ? `-${article.endPage}` : ""}`
                        : "—"}
                    </td>
                    <td>
                      <span
                        className={`admin-status${article.status === "PUBLISHED" && !scheduled ? " live" : ""}`}
                      >
                        {scheduled ? "SCHEDULED" : article.status}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="admin-link"
                        href={`/admin/journals/${journal.slug}/articles/${article.id}`}
                      >
                        Edit
                      </Link>
                      <form
                        action={assignArticleToIssue}
                        style={{ display: "inline", marginLeft: 12 }}
                      >
                        <input type="hidden" name="journalSlug" value={journal.slug} />
                        <input type="hidden" name="articleId" value={article.id} />
                        <input type="hidden" name="issueId" value="" />
                        <input type="hidden" name="returnIssueId" value={issue.id} />
                        <button className="admin-link" type="submit">
                          Remove
                        </button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No articles are assigned to this issue yet. Create articles from the
            Articles tab and assign this issue.
          </p>
        )}

        <form className="admin-card" action={assignArticleToIssue}>
          <input type="hidden" name="journalSlug" value={journal.slug} />
          <input type="hidden" name="issueId" value={issue.id} />
          <input type="hidden" name="returnIssueId" value={issue.id} />
          <h2>Add an article to this issue</h2>
          <p>
            Move an existing article into this issue. Articles already assigned
            here are excluded from the list.
          </p>
          <div className="admin-field">
            <label htmlFor="articleId">Article</label>
            <select id="articleId" name="articleId" required defaultValue="">
              <option value="" disabled>
                Select an article
              </option>
              {availableArticles.map((article) => (
                <option key={article.id} value={article.id}>
                  {article.title}
                  {article.issue ? ` — currently ${issueLabel(article.issue)}` : ""}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-form-actions">
            <button className="admin-button" type="submit">
              Add to issue
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
