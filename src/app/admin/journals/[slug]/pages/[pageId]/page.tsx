import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireJournalAccess } from "@/lib/admin";
import { deleteJournalPage, updateJournalPage } from "@/lib/admin-actions";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Edit page",
};

export default async function EditJournalPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/pages/[pageId]">) {
  const { slug, pageId } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const page = await db.journalPage.findFirst({
    where: { id: pageId, journalId: journal.id },
  });

  if (!page) notFound();

  return (
    <>
      {query.saved ? (
        <div className="admin-flash success" role="status">
          Page saved.
        </div>
      ) : null}
      {query.error ? (
        <div className="admin-flash error" role="alert">
          {String(query.error)}
        </div>
      ) : null}

      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">PUBLIC PAGE · /{page.slug}</p>
          <h1 className="admin-title">
            Edit <em>{page.title}.</em>
          </h1>
        </div>
        <div className="admin-actions">
          <Link
            className="admin-button secondary"
            href={`/admin/journals/${journal.slug}/pages`}
          >
            ← All pages
          </Link>
        </div>
      </header>

      <form className="admin-card" action={updateJournalPage}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <input type="hidden" name="pageId" value={page.id} />
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="title">Page title</label>
            <input id="title" name="title" defaultValue={page.title} required />
          </div>
          <div className="admin-field">
            <label htmlFor="pageSlug">Slug</label>
            <input
              id="pageSlug"
              name="pageSlug"
              defaultValue={page.slug}
              required
            />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Sort order</label>
            <input
              id="sortOrder"
              name="sortOrder"
              type="number"
              defaultValue={page.sortOrder}
            />
          </div>
          <div className="admin-field">
            <label className="admin-checkbox">
              <input
                type="checkbox"
                name="isVisible"
                defaultChecked={page.isVisible}
              />
              <span>Visible on the public site</span>
            </label>
          </div>
          <div className="admin-field full">
            <label htmlFor="excerpt">Excerpt</label>
            <textarea
              id="excerpt"
              name="excerpt"
              defaultValue={page.excerpt}
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="body">Page body (HTML)</label>
            <textarea
              id="body"
              name="body"
              className="code"
              defaultValue={page.body}
            />
            <span className="hint">
              Use the existing heading IDs to keep side navigation anchors
              working. Do not paste unverified claims or copied publisher text.
            </span>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save page
          </button>
          <span className="admin-hint">Saved changes appear on the public site.</span>
        </div>
      </form>

      <form className="admin-card" action={deleteJournalPage}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <input type="hidden" name="pageId" value={page.id} />
        <h2>Delete this page</h2>
        <p>
          Deleting removes the page from the CMS and the public site. This cannot
          be undone.
        </p>
        <button className="admin-button danger" type="submit">
          Delete page permanently
        </button>
      </form>
    </>
  );
}
