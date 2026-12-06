import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import { createNavigationItem } from "@/lib/admin-actions";
import { NavigationManager } from "@/components/admin/NavigationManager";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Navigation",
};

export default async function NavigationPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/navigation">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const items = await db.navigationItem.findMany({
    where: { journalId: journal.id, parentId: null },
    orderBy: [{ sortOrder: "asc" }, { label: "asc" }],
    include: {
      children: { orderBy: [{ sortOrder: "asc" }, { label: "asc" }] },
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
        Destinations are relative to the journal home. Use an empty destination
        for Home, <code>about</code> for a page, or a full URL for an external
        link. Drag rows to reorder top-level items.
      </div>

      <NavigationManager
        journalSlug={journal.slug}
        initialItems={items.map((item) => ({
          id: item.id,
          label: item.label,
          href: item.href,
          sortOrder: item.sortOrder,
          isVisible: item.isVisible,
          isExternal: item.isExternal,
          childrenCount: item.children.length,
        }))}
      />

      <form className="admin-card" action={createNavigationItem}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Add a navigation item</h2>
        <p>New items appear at the end of the public navigation.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="label">Label</label>
            <input id="label" name="label" required />
          </div>
          <div className="admin-field">
            <label htmlFor="href">Destination</label>
            <input id="href" name="href" required placeholder="e.g. about" />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="admin-field">
            <div style={{ display: "grid", gap: 8 }}>
              <label className="admin-checkbox">
                <input type="checkbox" name="isVisible" defaultChecked />
                <span>Visible</span>
              </label>
              <label className="admin-checkbox">
                <input type="checkbox" name="isExternal" />
                <span>External link</span>
              </label>
            </div>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Add navigation item
          </button>
        </div>
      </form>
    </>
  );
}
