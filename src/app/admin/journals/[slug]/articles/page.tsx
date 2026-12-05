import type { Metadata } from "next";
import Link from "next/link";
import { ArticleStatus } from "@prisma/client";
import { requireJournalAccess } from "@/lib/admin";
import { createArticle } from "@/lib/content-actions";
import { db } from "@/lib/db";
import { isScheduledPublication } from "@/lib/publishing";

export const metadata: Metadata = {
  title: "Articles",
};

function formatDate(value: Date | null) {
  if (!value) return "Not published";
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
  const volume = issue.volume ? `Vol. ${issue.volume}` : null;
  const number = issue.number ? `No. ${issue.number}` : null;
  return [volume, number, issue.year].filter(Boolean).join(" · ");
}

export default async function JournalArticlesPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/articles">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const [articles, issues, sections] = await Promise.all([
    db.article.findMany({
      where: { journalId: journal.id },
      orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
      include: {
        issue: true,
        section: true,
        _count: { select: { authors: true, files: true } },
      },
    }),
    db.issue.findMany({
      where: { journalId: journal.id },
      orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
    }),
    db.section.findMany({
      where: { journalId: journal.id },
      orderBy: { name: "asc" },
    }),
  ]);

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
        Only published articles appear on the public site. Featured articles are
        prioritised in the publisher homepage&apos;s latest-research carousel.
      </div>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>All articles</h2>
          <span>
            {articles.length} article{articles.length === 1 ? "" : "s"}
          </span>
        </div>

        {articles.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Article</th>
                <th>Issue</th>
                <th>Status</th>
                <th>Published</th>
                <th>Authors</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {articles.map((article) => {
                const scheduled =
                  article.status === "PUBLISHED" &&
                  isScheduledPublication(article.publishedAt);
                return (
                  <tr key={article.id}>
                    <td>
                      <span className="admin-table-main">{article.title}</span>
                      <span className="admin-table-sub">
                        {article.section?.name || "No section"}
                        {article.isFeatured ? " · Featured" : ""}
                        {article._count.files
                          ? ` · ${article._count.files} file${article._count.files === 1 ? "" : "s"}`
                          : ""}
                      </span>
                    </td>
                    <td>{article.issue ? issueLabel(article.issue) : "Unassigned"}</td>
                    <td>
                      <span
                        className={`admin-status${article.status === "PUBLISHED" && !scheduled ? " live" : ""}`}
                      >
                        {scheduled ? "SCHEDULED" : article.status}
                      </span>
                    </td>
                    <td>{formatDate(article.publishedAt)}</td>
                    <td>{article._count.authors}</td>
                    <td>
                      <Link
                        className="admin-link"
                        href={`/admin/journals/${journal.slug}/articles/${article.id}`}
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
            No articles exist yet. Create the first article below, then add
            authors, files, and publication details.
          </p>
        )}
      </section>

      <form className="admin-card" action={createArticle}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Create an article</h2>
        <p>
          New articles start with the selected status. You can edit every field
          and add authors and files after creating the record.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field full">
            <label htmlFor="title">Article title</label>
            <input id="title" name="title" required />
          </div>
          <div className="admin-field">
            <label htmlFor="issueId">Issue</label>
            <select id="issueId" name="issueId" defaultValue="">
              <option value="">Unassigned</option>
              {issues.map((issue) => (
                <option key={issue.id} value={issue.id}>
                  {issueLabel(issue)}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="sectionId">Section</label>
            <select id="sectionId" name="sectionId" defaultValue="">
              <option value="">Unassigned</option>
              {sections.map((section) => (
                <option key={section.id} value={section.id}>
                  {section.name}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="status">Status</label>
            <select id="status" name="status" defaultValue={ArticleStatus.DRAFT}>
              {Object.values(ArticleStatus).map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label className="admin-checkbox">
              <input type="checkbox" name="isFeatured" />
              <span>Feature in the network latest-research carousel</span>
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Create article
          </button>
        </div>
      </form>
    </>
  );
}
