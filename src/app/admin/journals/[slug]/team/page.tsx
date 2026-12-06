import type { Metadata } from "next";
import { requireJournalAccess } from "@/lib/admin";
import { db } from "@/lib/db";
import { createJournalMember, deleteJournalMember } from "@/lib/admin-actions";

export const metadata: Metadata = {
  title: "Journal team",
};

const roles = ["MANAGER", "EDITOR", "SECTION_EDITOR", "REVIEWER", "AUTHOR"] as const;

export default async function JournalTeamPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/team">) {
  const { slug } = await params;
  const query = await searchParams;
  const { journal } = await requireJournalAccess(slug);

  const members = await db.journalMember.findMany({
    where: { journalId: journal.id },
    include: { user: { select: { id: true, name: true, email: true, role: true } } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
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

      <section className="admin-card">
        <h2>Journal team</h2>
        <p>Assign CMS and editorial access to existing user accounts by email.</p>
        {members.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Active</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {members.map((member) => (
                <tr key={member.id}>
                  <td>{member.user.name}</td>
                  <td>{member.user.email}</td>
                  <td>{member.role}</td>
                  <td>{member.isActive ? "Yes" : "No"}</td>
                  <td>
                    <form action={deleteJournalMember}>
                      <input type="hidden" name="journalSlug" value={journal.slug} />
                      <input type="hidden" name="userId" value={member.userId} />
                      <button className="admin-button secondary" type="submit">Remove</button>
                    </form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p>No journal team members yet.</p>
        )}
      </section>

      <form className="admin-card" action={createJournalMember}>
        <input type="hidden" name="journalSlug" value={journal.slug} />
        <h2>Add or update member</h2>
        <p>The user account must already exist.</p>
        <div className="admin-form-grid">
          <div className="admin-field">
            <label htmlFor="email">User email</label>
            <input id="email" name="email" type="email" required />
          </div>
          <div className="admin-field">
            <label htmlFor="role">Role</label>
            <select id="role" name="role" defaultValue="EDITOR">
              {roles.map((role) => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          </div>
          <div className="admin-field">
            <label htmlFor="title">Title</label>
            <input id="title" name="title" placeholder="e.g. Managing Editor" />
          </div>
          <div className="admin-field">
            <label className="admin-check">
              <input type="checkbox" name="isActive" defaultChecked />
              Active
            </label>
          </div>
        </div>
        <div className="admin-form-actions">
          <button className="admin-button" type="submit">Save member</button>
        </div>
      </form>
    </>
  );
}
