import type { Metadata } from "next";
import Link from "next/link";
import { requireJournalAccess } from "@/lib/admin";
import { createIssue } from "@/lib/content-actions";
import { db } from "@/lib/db";
import { isScheduledPublication } from "@/lib/publishing";

export const metadata: Metadata = {
  title: "Issues",
};

function formatDate(value: Date | null) {
  if (!value) return "Draft";
  return value.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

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

export default async function JournalIssuesPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/issues">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const issues = await db.issue.findMany({
    where: { journalId: journal.id },
    orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
    include: {
      _count: {
        select: { articles: true },
      },
    },
  });

  return (
    <>
      {query.saved ? (
        <div className="admin-flash success" role="status">
          {String(query.saved)}
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <div className="admin-note">
        An issue appears on the public site only when it has a publication date.
        Marking an issue as current replaces the journal&apos;s current-issue
        selection.
      </div>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>All issues</h2>
          <span>
            {issues.length} issue{issues.length === 1 ? "" : "s"}
          </span>
        </div>

        {issues.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Issue</th>
                <th>Year</th>
                <th>Articles</th>
                <th>Published</th>
                <th>Status</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {issues.map((issue) => {
                const scheduled = isScheduledPublication(issue.publishedAt);
                return (
                  <tr key={issue.id}>
                    <td>
                      <span className="admin-table-main">
                        {issueLabel(issue)}
                      </span>
                      <span className="admin-table-sub">
                        {issue.volume ? `Vol. ${issue.volume}` : "No volume"}
                        {issue.number ? ` · No. ${issue.number}` : ""}
                        {issue.slug ? ` · /${issue.slug}` : ""}
                      </span>
                    </td>
                    <td>{issue.year}</td>
                    <td>{issue._count.articles}</td>
                    <td>{formatDate(issue.publishedAt)}</td>
                    <td>
                      <span
                        className={`admin-status${issue.publishedAt && !scheduled ? " live" : ""}`}
                      >
                        {scheduled
                          ? "Scheduled"
                          : issue.isCurrent
                            ? "Current"
                            : issue.publishedAt
                              ? "Published"
                              : "Draft"}
                      </span>
                    </td>
                    <td>
                      <Link
                        className="admin-link"
                        href={`/admin/journals/${journal.slug}/issues/${issue.id}`}
                      >
                        Edit
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No issues exist yet. Create the first issue to populate the current
            issue page and archive.
          </p>
        )}
      </section>

      <form className="admin-card" action={createIssue}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Create an issue</h2>
        <p>
          You can save a draft now and add its description, cover, and articles
          after creating it.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="year">Year</label>
            <input
              id="year"
              name="year"
              type="number"
              defaultValue={new Date().getFullYear()}
              required
            />
          </div>
          <div className="admin-field">
            <label htmlFor="title">Issue title</label>
            <input id="title" name="title" placeholder="e.g. Spring collection" />
          </div>
          <div className="admin-field">
            <label htmlFor="volume">Volume</label>
            <input id="volume" name="volume" type="number" />
          </div>
          <div className="admin-field">
            <label htmlFor="number">Issue number</label>
            <input id="number" name="number" type="number" />
          </div>
          <div className="admin-field">
            <label htmlFor="publishedAt">Publication date</label>
            <input id="publishedAt" name="publishedAt" type="date" />
            <span className="hint">Leave blank to keep the issue as a draft.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="issueSlug">Slug</label>
            <input
              id="issueSlug"
              name="issueSlug"
              placeholder="Generated from title, volume and number"
            />
          </div>
          <div className="admin-field full">
            <label className="admin-checkbox">
              <input type="checkbox" name="isCurrent" />
              <span>Make this the journal&apos;s current issue</span>
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Create issue
          </button>
        </div>
      </form>
    </>
  );
}
