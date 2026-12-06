"use client";

import { useState, useTransition } from "react";
import { deleteNavigationItem, reorderNavigation, updateNavigation } from "@/lib/admin-actions";

type NavItem = {
  id: string;
  label: string;
  href: string;
  sortOrder: number;
  isVisible: boolean;
  isExternal: boolean;
  childrenCount: number;
};

export function NavigationManager({
  journalSlug,
  initialItems,
}: {
  journalSlug: string;
  initialItems: NavItem[];
}) {
  const [items, setItems] = useState(initialItems);
  const [dragging, setDragging] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function move(dragId: string, overId: string) {
    if (dragId === overId) return;
    setItems((current) => {
      const from = current.findIndex((item) => item.id === dragId);
      const to = current.findIndex((item) => item.id === overId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  return (
    <form className="admin-card" action={updateNavigation}>
      <input type="hidden" name="journalSlug" value={journalSlug} />
      <input type="hidden" name="order" value={JSON.stringify(items.map((item) => item.id))} />
      <h2>Public navigation</h2>
      <p>Drag rows to reorder. Save navigation to persist labels/links, or Save order to persist drag order only.</p>

      {items.length ? (
        <table className="admin-table">
          <thead>
            <tr>
              <th>Order</th>
              <th>Label</th>
              <th>Destination</th>
              <th>Visible</th>
              <th>External</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr
                key={item.id}
                draggable
                onDragStart={() => setDragging(item.id)}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragging) move(dragging, item.id);
                }}
                onDragEnd={() => setDragging(null)}
                style={{ opacity: dragging === item.id ? 0.45 : 1, cursor: "grab" }}
              >
                <td>
                  <span className="admin-hint" style={{ fontFamily: "var(--font-mono)" }}>⋮⋮ {index + 1}</span>
                </td>
                <td>
                  <input
                    name={`label:${item.id}`}
                    defaultValue={item.label}
                    aria-label={`Label for ${item.label}`}
                  />
                  {item.childrenCount ? (
                    <span className="admin-table-sub">
                      {item.childrenCount} child item{item.childrenCount === 1 ? "" : "s"}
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
        <p className="admin-empty">No navigation items exist. Add the first item below.</p>
      )}

      <div className="admin-form-actions">
        <button className="admin-button" type="submit">
          Save navigation
        </button>
        <button
          className="admin-button secondary"
          type="button"
          disabled={pending}
          onClick={() => {
            const formData = new FormData();
            formData.set("journalSlug", journalSlug);
            formData.set("order", JSON.stringify(items.map((item) => item.id)));
            startTransition(async () => {
              await reorderNavigation(formData);
            });
          }}
        >
          {pending ? "Saving..." : "Save order"}
        </button>
      </div>
    </form>
  );
}
