import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireJournalAccess } from "@/lib/admin";
import { deleteJournalPage, updateJournalPage } from "@/lib/admin-actions";
import { PageBuilder } from "@/components/admin/PageBuilder";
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
    include: { blocks: { orderBy: { sortOrder: "asc" } } },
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
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save page details
          </button>
          <span className="admin-hint">Saved changes appear on the public site.</span>
        </div>

        <details style={{ marginTop: 20 }}>
          <summary className="admin-hint" style={{ cursor: "pointer" }}>Advanced HTML (optional)</summary>
          <div className="admin-field full" style={{ marginTop: 12 }}>
            <label htmlFor="body">Page body (HTML)</label>
            <textarea
              id="body"
              name="body"
              className="code"
              defaultValue={page.body}
            />
            <span className="hint">
              Use this only when blocks are not enough. Blocks render after this content.
            </span>
          </div>
        </details>
      </form>

      <PageBuilder
        journalSlug={journal.slug}
        pageId={page.id}
        initialBlocks={page.blocks.map((block) => ({
          id: block.id,
          kind: block.kind,
          heading: block.heading,
          body: block.body,
          settings: block.settings,
          sortOrder: block.sortOrder,
          isVisible: block.isVisible,
        }))}
      />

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
