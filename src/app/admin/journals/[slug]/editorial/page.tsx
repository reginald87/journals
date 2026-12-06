import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import {
  createEditorialMember,
  deleteEditorialMember,
  updateEditorialMember,
} from "@/lib/admin-actions";
import { RichTextField } from "@/components/admin/RichTextField";
import { db } from "@/lib/db";
import { mediaHref } from "@/lib/media";

export const metadata: Metadata = {
  title: "Editorial board",
};

export default async function EditorialBoardAdminPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/editorial">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const members = await db.editorialMember.findMany({
    where: { journalId: journal.id },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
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
        Add only editorial members who have confirmed their role and
        affiliation. Members are grouped by role on the public editorial board.
      </div>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Current editorial team</h2>
          <span>
            {members.length} member{members.length === 1 ? "" : "s"}
          </span>
        </div>

        {members.length ? (
          <div className="admin-editorial-list">
            {members.map((member) => (
              <details className="admin-editorial-item" key={member.id}>
                <summary>
                  {member.name}
                  <span>
                    {member.role} · {member.affiliation || "No affiliation"} ·{" "}
                    {member.isVisible ? "Visible" : "Hidden"}
                  </span>
                </summary>
                <form action={updateEditorialMember}>
                  <input type="hidden" name="journalSlug" value={journal.slug} />
                  <input type="hidden" name="memberId" value={member.id} />
                  <div className="admin-form-grid">
                    <div className="admin-field">
                      <label htmlFor={`name-${member.id}`}>Name</label>
                      <input
                        id={`name-${member.id}`}
                        name="name"
                        defaultValue={member.name}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`role-${member.id}`}>Role / title</label>
                      <input
                        id={`role-${member.id}`}
                        name="role"
                        defaultValue={member.role}
                        required
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`affiliation-${member.id}`}>
                        Affiliation
                      </label>
                      <input
                        id={`affiliation-${member.id}`}
                        name="affiliation"
                        defaultValue={member.affiliation}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`email-${member.id}`}>Email</label>
                      <input
                        id={`email-${member.id}`}
                        name="email"
                        type="email"
                        defaultValue={member.email ?? ""}
                      />
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`photoFile-${member.id}`}>Photo</label>
                      <input
                        id={`photoFile-${member.id}`}
                        name="photoFile"
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                      />
                      <span className="admin-hint">
                        Square portrait, 800 × 800 px recommended (up to 8 MB).
                      </span>
                      {member.photoUrl ? (
                        <div className="admin-media-preview">
                          <img src={mediaHref(member.photoUrl) ?? ""} alt="" />
                          <label className="admin-check">
                            <input type="checkbox" name="removePhoto" /> Remove
                            current photo
                          </label>
                        </div>
                      ) : null}
                    </div>
                    <div className="admin-field">
                      <label htmlFor={`sortOrder-${member.id}`}>Sort order</label>
                      <input
                        id={`sortOrder-${member.id}`}
                        name="sortOrder"
                        type="number"
                        defaultValue={member.sortOrder}
                      />
                    </div>
                    <div className="admin-field full">
                      <RichTextField
                        name="bio"
                        label="Short biography"
                        rows={4}
                        defaultValue={member.bio}
                      />
                    </div>
                    <div className="admin-field full">
                      <label className="admin-checkbox">
                        <input
                          type="checkbox"
                          name="isVisible"
                          defaultChecked={member.isVisible}
                        />
                        <span>Visible on the public editorial board</span>
                      </label>
                    </div>
                  </div>
                  <div className="admin-form-actions">
                    <button className="admin-button" type="submit">
                      Save member
                    </button>
                    <button
                      className="admin-button danger"
                      type="submit"
                      formAction={deleteEditorialMember}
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
            No editorial members have been added. The public editorial board will
            show a content placeholder.
          </p>
        )}
      </section>

      <form className="admin-card" action={createEditorialMember}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Add an editorial member</h2>
        <p>New members are visible on the public site unless hidden.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="name">Name</label>
            <input id="name" name="name" required />
          </div>
          <div className="admin-field">
            <label htmlFor="role">Role / title</label>
            <input id="role" name="role" required placeholder="e.g. Editor-in-Chief" />
          </div>
          <div className="admin-field">
            <label htmlFor="affiliation">Affiliation</label>
            <input id="affiliation" name="affiliation" />
          </div>
          <div className="admin-field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" />
          </div>
          <div className="admin-field">
            <label htmlFor="photoFile">Photo</label>
            <input
              id="photoFile"
              name="photoFile"
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
            />
            <span className="admin-hint">
              Square portrait, 800 × 800 px recommended (up to 8 MB).
            </span>
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="admin-field full">
            <RichTextField name="bio" label="Short biography" rows={4} defaultValue="" />
          </div>
          <div className="admin-field full">
            <label className="admin-checkbox">
              <input type="checkbox" name="isVisible" defaultChecked />
              <span>Visible on the public editorial board</span>
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">
            Add editorial member
          </button>
        </div>
      </form>
    </>
  );
}
