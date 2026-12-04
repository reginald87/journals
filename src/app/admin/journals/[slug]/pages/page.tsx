import type { Metadata } from "next";
import Link from "next/link";
import { requireJournalAccess } from "@/lib/admin";
import { createJournalPage } from "@/lib/admin-actions";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Pages",
};

export default async function JournalPagesPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/pages">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const pages = await db.journalPage.findMany({
    where: { journalId: journal.id },
    orderBy: [{ sortOrder: "asc" }, { title: "asc" }],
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

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Public pages</h2>
          <span>{pages.length} page{pages.length === 1 ? "" : "s"}</span>
        </div>
        {pages.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Page</th>
                <th>Slug</th>
                <th>Visible</th>
                <th>Updated</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {pages.map((page) => (
                <tr key={page.id}>
                  <td>
                    <span className="admin-table-main">{page.title}</span>
                    {page.excerpt ? (
                      <span className="admin-table-sub">{page.excerpt}</span>
                    ) : null}
                  </td>
                  <td>/{page.slug}</td>
                  <td>
                    <span
                      className={`admin-status${page.isVisible ? " live" : ""}`}
                    >
                      {page.isVisible ? "Visible" : "Hidden"}
                    </span>
                  </td>
                  <td>
                    {page.updatedAt.toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td>
                    <Link
                      className="admin-link"
                      href={`/admin/journals/${journal.slug}/pages/${page.id}`}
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
            No CMS pages exist for this journal yet. Create the first page below.
          </p>
        )}
      </section>

      <form className="admin-card" action={createJournalPage}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Create a page</h2>
        <p>
          New pages are available at <code>/journals/{journal.slug}/&lt;slug&gt;</code>{" "}
          on the preview host and <code>/&lt;slug&gt;</code> on the journal
          subdomain. Navigation must be updated separately.
        </p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="title">Page title</label>
            <input id="title" name="title" required />
          </div>
          <div className="admin-field">
            <label htmlFor="pageSlug">Slug</label>
            <input id="pageSlug" name="pageSlug" placeholder="Generated from title" />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="admin-field">
            <label className="admin-checkbox">
              <input type="checkbox" name="isVisible" defaultChecked />
              <span>Visible on the public site</span>
            </label>
          </div>
          <div className="admin-field full">
            <label htmlFor="excerpt">Excerpt</label>
            <textarea id="excerpt" name="excerpt" />
          </div>
          <div className="admin-field full">
            <label htmlFor="body">Page body (HTML)</label>
            <textarea id="body" name="body" className="code" />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Create page
          </button>
        </div>
      </form>
    </>
  );
}
