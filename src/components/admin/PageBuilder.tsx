"use client";

import { useState, useTransition } from "react";
import { createPageBlock, deletePageBlock, reorderPageBlocks, updatePageBlock } from "@/lib/admin-actions";
import { RichTextField } from "./RichTextField";

type Block = {
  id: string;
  kind: "RICH_TEXT" | "CALLOUT" | "CTA" | "LINK_LIST" | "IMAGE" | "CAROUSEL";
  heading: string;
  body: string;
  settings: string;
  sortOrder: number;
  isVisible: boolean;
};

const kinds: Array<{ kind: Block["kind"]; label: string; hint: string }> = [
  { kind: "RICH_TEXT", label: "Text", hint: "Heading and paragraphs" },
  { kind: "CALLOUT", label: "Callout", hint: "Highlighted note" },
  { kind: "CTA", label: "Button", hint: "Call to action" },
  { kind: "LINK_LIST", label: "Link list", hint: "List of links" },
  { kind: "IMAGE", label: "Image", hint: "Image with caption" },
  { kind: "CAROUSEL", label: "Carousel", hint: "Multiple images/slides" },
];

function parseSettings(value: string) {
  try {
    return JSON.parse(value || "{}") as Record<string, unknown>;
  } catch {
    return {} as Record<string, unknown>;
  }
}

function linksToText(settings: Record<string, unknown>) {
  const links = Array.isArray(settings.links) ? settings.links : [];
  return links
    .map((item) => {
      const record = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
      const label = typeof record?.label === "string" ? record.label : "";
      const href = typeof record?.href === "string" ? record.href : "";
      return label && href ? `${label} | ${href}` : "";
    })
    .filter(Boolean)
    .join("\n");
}

function imagesToText(settings: Record<string, unknown>) {
  const images = Array.isArray(settings.images) ? settings.images : [];
  return images
    .map((item) => {
      const record = item && typeof item === "object" ? (item as Record<string, unknown>) : null;
      const key = typeof record?.key === "string" ? record.key : "";
      const alt = typeof record?.alt === "string" ? record.alt : "";
      const caption = typeof record?.caption === "string" ? record.caption : "";
      return key ? [key, alt, caption].filter((v, i) => v || i === 0).join(" | ") : "";
    })
    .filter(Boolean)
    .join("\n");
}

export function PageBuilder({
  journalSlug,
  pageId,
  initialBlocks,
}: {
  journalSlug: string;
  pageId: string;
  initialBlocks: Block[];
}) {
  const [blocks, setBlocks] = useState(initialBlocks);
  const [dragging, setDragging] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function move(dragId: string, overId: string) {
    if (dragId === overId) return;
    setBlocks((current) => {
      const from = current.findIndex((b) => b.id === dragId);
      const to = current.findIndex((b) => b.id === overId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }

  return (
    <div className="admin-card">
      <h2>Visual page builder</h2>
      <p>Add blocks, edit content, then drag cards to reorder. Save each block after editing it.</p>

      <div className="admin-form-actions" style={{ marginBottom: 16, flexWrap: "wrap" }}>
        {kinds.map((item) => (
          <form key={item.kind} action={createPageBlock}>
            <input type="hidden" name="journalSlug" value={journalSlug} />
            <input type="hidden" name="pageId" value={pageId} />
            <input type="hidden" name="kind" value={item.kind} />
            <button className="admin-button secondary" type="submit" title={item.hint}>
              + {item.label}
            </button>
          </form>
        ))}
      </div>

      {blocks.length ? (
        <div style={{ display: "grid", gap: 16 }}>
          {blocks.map((block, index) => {
            const settings = parseSettings(block.settings);
            return (
              <section
                key={block.id}
                id={`block-${block.id}`}
                className="admin-card"
                style={{ margin: 0, opacity: dragging === block.id ? 0.45 : 1 }}
                draggable
                onDragStart={() => setDragging(block.id)}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (dragging) move(dragging, block.id);
                }}
                onDragEnd={() => setDragging(null)}
              >
                <div className="admin-section-head" style={{ marginBottom: 12 }}>
                  <h2 style={{ margin: 0, fontSize: 16 }}>
                    <span style={{ cursor: "grab", marginRight: 8 }}>⋮⋮</span>
                    {index + 1}. {kinds.find((k) => k.kind === block.kind)?.label ?? block.kind}
                  </h2>
                  <span>{block.isVisible ? "Visible" : "Hidden"}</span>
                </div>

                <form action={updatePageBlock}>
                  <input type="hidden" name="journalSlug" value={journalSlug} />
                  <input type="hidden" name="pageId" value={pageId} />
                  <input type="hidden" name="blockId" value={block.id} />
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label>Heading</label>
                      <input name="heading" defaultValue={block.heading} />
                    </div>
                    <div className="admin-field">
                      <label>Order</label>
                      <input name="sortOrder" type="number" defaultValue={index} />
                    </div>

                    {(block.kind === "RICH_TEXT" || block.kind === "CALLOUT" || block.kind === "CTA") && (
                      <div className="admin-field full">
                        <RichTextField
                          name="body"
                          label={block.kind === "CTA" ? "Text" : "Body"}
                          rows={5}
                          defaultValue={block.body}
                          hint="Use the toolbar for headings, lists, links, and formatting."
                        />
                      </div>
                    )}

                    {block.kind === "CALLOUT" && (
                      <div className="admin-field">
                        <label>Tone</label>
                        <select name="tone" defaultValue={typeof settings.tone === "string" ? settings.tone : "note"}>
                          <option value="note">Note</option>
                          <option value="important">Important</option>
                        </select>
                      </div>
                    )}

                    {block.kind === "CTA" && (
                      <>
                        <div className="admin-field">
                          <label>Button label</label>
                          <input name="buttonLabel" defaultValue={typeof settings.buttonLabel === "string" ? settings.buttonLabel : ""} />
                        </div>
                        <div className="admin-field">
                          <label>Button link</label>
                          <input name="buttonHref" defaultValue={typeof settings.buttonHref === "string" ? settings.buttonHref : ""} placeholder="submit or https://..." />
                        </div>
                      </>
                    )}

                    {block.kind === "LINK_LIST" && (
                      <div className="admin-field full">
                        <label>Links</label>
                        <textarea name="links" rows={5} defaultValue={linksToText(settings)} placeholder={"Label | href"} />
                        <span className="admin-hint">One per line: <code>Label | href</code></span>
                      </div>
                    )}

                    {block.kind === "IMAGE" && (
                      <>
                        <div className="admin-field full">
                          <label>Image key / URL</label>
                          <input name="imageKey" defaultValue={typeof settings.imageKey === "string" ? settings.imageKey : ""} placeholder="media/... or https://..." />
                        </div>
                        <div className="admin-field">
                          <label>Alt text</label>
                          <input name="alt" defaultValue={typeof settings.alt === "string" ? settings.alt : ""} />
                        </div>
                        <div className="admin-field">
                          <label>Caption</label>
                          <input name="caption" defaultValue={typeof settings.caption === "string" ? settings.caption : ""} />
                        </div>
                      </>
                    )}

                    {block.kind === "CAROUSEL" && (
                      <>
                        <div className="admin-field full">
                          <label>Carousel images</label>
                          <textarea name="images" rows={6} defaultValue={imagesToText(settings)} placeholder={"media/your-image.jpg | Alt text | Caption"} />
                          <span className="admin-hint">One per line: <code>image key or URL | alt | caption</code>. Add multiple lines for multiple slides.</span>
                        </div>
                        <div className="admin-field">
                          <label>Slide duration (ms)</label>
                          <input name="interval" type="number" min="2000" step="500" defaultValue={typeof settings.interval === "number" ? settings.interval : 6000} />
                        </div>
                      </>
                    )}

                    <div className="admin-field">
                      <label className="admin-check">
                        <input type="checkbox" name="isVisible" defaultChecked={block.isVisible} />
                        Visible
                      </label>
                    </div>
                  </div>

                  <div className="admin-form-actions">
                    <button className="admin-button" type="submit">Save block</button>
                    <button className="admin-button danger" type="submit" formAction={deletePageBlock}>Delete block</button>
                  </div>
                </form>
              </section>
            );
          })}
        </div>
      ) : (
        <p className="admin-empty">No blocks yet. Add one above.</p>
      )}

      <div className="admin-form-actions" style={{ marginTop: 16 }}>
        <button
          className="admin-button secondary"
          type="button"
          disabled={pending || blocks.length === 0}
          onClick={() => {
            const formData = new FormData();
            formData.set("journalSlug", journalSlug);
            formData.set("pageId", pageId);
            formData.set("order", JSON.stringify(blocks.map((b) => b.id)));
            startTransition(async () => {
              await reorderPageBlocks(formData);
            });
          }}
        >
          {pending ? "Saving..." : "Save block order"}
        </button>
      </div>
    </div>
  );
}
