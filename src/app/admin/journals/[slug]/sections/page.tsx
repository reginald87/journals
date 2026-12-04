import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import {
  createSection,
  deleteSection,
  updateSection,
} from "@/lib/content-actions";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Sections",
};

export default async function JournalSectionsPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/sections">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const sections = await db.section.findMany({
    where: { journalId: journal.id },
    orderBy: { name: "asc" },
    include: {
      _count: {
        select: { articles: true, submissions: true },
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
        Sections group articles and submissions by article type. Editing or
        deleting a section does not delete its articles; affected articles
        become unassigned.
      </div>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Journal sections</h2>
          <span>
            {sections.length} section{sections.length === 1 ? "" : "s"}
          </span>
        </div>

        {sections.length ? (
          <div className="admin-editorial-list">
            {sections.map((section) => (
              <details className="admin-editorial-item" key={section.id}>
                <summary>
                  {section.name}
                  <span>
                    /{section.slug} · {section._count.articles} article
                    {section._count.articles === 1 ? "" : "s"} ·{" "}
                    {section._count.submissions} submission
                    {section._count.submissions === 1 ? "" : "s"}
                  </span>
                </summary>
                <form action={updateSection}>
                  <input type="hidden" name="journalSlug" value={journal.slug} />
                  <input type="hidden" name="sectionId" value={section.id} />
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor={`section-name-${section.id}`}>Name</label>
                      <input
                        id={`section-name-${section.id}`}
                        name="name"
                        defaultValue={section.name}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`section-slug-${section.id}`}>Slug</label>
                      <input
                        id={`section-slug-${section.id}`}
                        name="sectionSlug"
                        defaultValue={section.slug}
                        required
                      />
                    </div>
                    <div className="admin-field full">
                      <label htmlFor={`section-summary-${section.id}`}>
                        Summary
                      </label>
                      <textarea
                        id={`section-summary-${section.id}`}
                        name="summary"
                        defaultValue={section.summary}
                      />
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button className="admin-button" type="submit">
                      Save section
                    </button>
                    <button
                      className="admin-button danger"
                      type="submit"
                      formAction={deleteSection}
                    >
                      Delete
                    </button>
                  </div>
                </form>
              </details>
            ))}
          </div>
        ) : (
          <p className="admin-empty">
            No sections have been created. Articles can still be published
            without a section, but sections make the archive easier to browse.
          </p>
        )}
      </section>

      <form className="admin-card" action={createSection}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Add a section</h2>
        <p>Use a short, stable name that authors will recognise.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="name">Section name</label>
            <input id="name" name="name" required />
          </div>
          <div className="admin-field">
            <label htmlFor="sectionSlug">Slug</label>
            <input
              id="sectionSlug"
              name="sectionSlug"
              placeholder="Generated from the name"
            />
          </div>
          <div className="admin-field full">
            <label htmlFor="summary">Summary</label>
            <textarea id="summary" name="summary" />
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Add section
          </button>
        </div>
      </form>
    </>
  );
}
