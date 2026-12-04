import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireJournalAccess } from "@/lib/admin";
import { deleteIssue, updateIssue } from "@/lib/content-actions";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Edit issue",
};

function dateInput(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

export default async function EditIssuePage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/issues/[issueId]">) {
  const { slug, issueId } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const issue = await db.issue.findFirst({
    where: { id: issueId, journalId: journal.id },
    include: {
      articles: {
        orderBy: [{ startPage: "asc" }, { title: "asc" }],
        select: {
          id: true,
          title: true,
          status: true,
          startPage: true,
          endPage: true,
        },
      },
    },
  });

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
            <label htmlFor="description">Issue description</label>
            <textarea
              id="description"
              name="description"
              defaultValue={issue.description}
            />
          </div>
          <div className="admin-field">
            <label htmlFor="coverUrl">Cover image URL</label>
            <input
              id="coverUrl"
              name="coverUrl"
              defaultValue={issue.coverUrl ?? ""}
            />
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
              {issue.articles.map((article) => (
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
                      className={`admin-status${article.status === "PUBLISHED" ? " live" : ""}`}
                    >
                      {article.status}
                    </span>
                  </td>
                  <td>
                    <Link
                      className="admin-link"
                      href={`/admin/journals/${journal.slug}/articles/${article.id}`}
                    >
                      Edit
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No articles are assigned to this issue yet. Create articles from the
            Articles tab and assign this issue.
          </p>
        )}
      </section>
    </>
  );
}
