import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import {
  createNavigationItem,
  deleteNavigationItem,
  updateNavigation,
} from "@/lib/admin-actions";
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
        link. Visibility and order are applied to the public navigation.
      </div>

      <form className="admin-card" action={updateNavigation}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Public navigation</h2>
        <p>Edit the labels, destinations, order, and visibility of each item.</p>

        {items.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Label</th>
                <th>Destination</th>
                <th>Order</th>
                <th>Visible</th>
                <th>External</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <input
                      name={`label:${item.id}`}
                      defaultValue={item.label}
                      aria-label={`Label for ${item.label}`}
                    />
                    {item.children.length ? (
                      <span className="admin-table-sub">
                        {item.children.length} child item
                        {item.children.length === 1 ? "" : "s"}
                      </span>
                    ) : null}
                  </td>
                  <td>
                    <input
                      name={`href:${item.id}`}
                      defaultValue={item.href}
                      aria-label={`Destination for ${item.label}`}
                    />
                  </td>
                  <td>
                    <input
                      name={`sortOrder:${item.id}`}
                      type="number"
                      defaultValue={item.sortOrder}
                      aria-label={`Order for ${item.label}`}
                      style={{ width: 70 }}
                    />
                  </td>
                  <td>
                    <input
                      name={`visible:${item.id}`}
                      type="checkbox"
                      defaultChecked={item.isVisible}
                      aria-label={`Visible: ${item.label}`}
                    />
                  </td>
                  <td>
                    <input
                      name={`external:${item.id}`}
                      type="checkbox"
                      defaultChecked={item.isExternal}
                      aria-label={`External: ${item.label}`}
                    />
                  </td>
                  <td>
                    <button
                      className="admin-link danger"
                      type="submit"
                      formAction={deleteNavigationItem}
                      name="itemId"
                      value={item.id}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No navigation items exist. Add the first item below.
          </p>
        )}

        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Save navigation
          </button>
        </div>
      </form>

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
