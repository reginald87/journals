import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import {
  createEditorialMember,
  deleteEditorialMember,
  updateEditorialMember,
} from "@/lib/admin-actions";
import { db } from "@/lib/db";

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
                      <label htmlFor={`photoUrl-${member.id}`}>Photo URL</label>
                      <input
                        id={`photoUrl-${member.id}`}
                        name="photoUrl"
                        defaultValue={member.photoUrl ?? ""}
                      />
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
                      <label htmlFor={`bio-${member.id}`}>Short biography</label>
                      <textarea
                        id={`bio-${member.id}`}
                        name="bio"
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
            <label htmlFor="photoUrl">Photo URL</label>
            <input id="photoUrl" name="photoUrl" />
          </div>
          <div className="admin-field">
            <label htmlFor="sortOrder">Sort order</label>
            <input id="sortOrder" name="sortOrder" type="number" defaultValue={0} />
          </div>
          <div className="admin-field full">
            <label htmlFor="bio">Short biography</label>
            <textarea id="bio" name="bio" />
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
