import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requirePublisherAdmin } from "@/lib/admin";
import { db } from "@/lib/db";
import { createAdminUser, deleteAdminUser, updateAdminUser } from "@/lib/bulk-actions";

export const metadata: Metadata = { title: "Admin users" };

const ROLES = ["SUPER_ADMIN","PUBLISHER_ADMIN","JOURNAL_MANAGER","EDITOR","REVIEWER","AUTHOR"] as const;

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const user = await requirePublisherAdmin();
  const q = await searchParams;
  const users = await db.user.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }],
    select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true, _count: { select: { memberships: true } } },
  });

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">PUBLISHER ADMIN</p>
          <h1 className="admin-title">Admin <em>users.</em></h1>
          <p className="admin-lead">Create and manage staff accounts. Changes are recorded in the audit log.</p>
        </div>
      </header>

      {q.saved ? <div className="admin-flash success" role="status">{q.saved}</div> : null}
      {q.error ? <div className="admin-flash error" role="alert">{q.error}</div> : null}

      <form className="admin-card" action={createAdminUser}>
        <h2>Create user</h2>
        <p>Create an admin or staff account. Share the password securely with the user.</p>
        <div className="admin-form-grid">
          <div className="admin-field"><label htmlFor="name">Full name</label><input id="name" name="name" required minLength={2} /></div>
          <div className="admin-field"><label htmlFor="email">Email</label><input id="email" name="email" type="email" required /></div>
          <div className="admin-field">
            <label htmlFor="role">Role</label>
            <select id="role" name="role" defaultValue="JOURNAL_MANAGER">
              {ROLES.map((r) => <option key={r} value={r}>{r.replaceAll("_", " ")}</option>)}
            </select>
          </div>
          <div className="admin-field"><label htmlFor="password">Temporary password</label><input id="password" name="password" type="password" minLength={8} required /></div>
          <div className="admin-field"><label htmlFor="affiliation">Affiliation (optional)</label><input id="affiliation" name="affiliation" /></div>
        </div>
        <div className="admin-form-actions"><button className="admin-button" type="submit">Create user</button></div>
      </form>

      <section className="admin-section">
        <div className="admin-section-head"><h2>All users</h2><span>{users.length}</span></div>
        <table className="admin-table">
          <thead><tr><th>Name</th><th>Email</th><th>Role / Status</th><th>Memberships</th><th>Update</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td><span className="admin-table-main">{u.name}{u.id === user.id ? " (you)" : ""}</span><span className="admin-table-sub">Created {u.createdAt.toLocaleDateString("en-GB")}</span></td>
                <td>{u.email}</td>
                <td><span className={`admin-status${u.isActive ? " live" : ""}`}>{u.role.replaceAll("_", " ")}</span>{!u.isActive ? <span className="admin-table-sub">Inactive</span> : null}</td>
                <td>{u._count.memberships}</td>
                <td>
                  <form action={updateAdminUser} className="admin-inline-form">
                    <input type="hidden" name="userId" value={u.id} />
                    <input name="name" defaultValue={u.name} required minLength={2} style={{minWidth:140}} />
                    <input name="email" type="email" defaultValue={u.email} required style={{minWidth:180}} />
                    <select name="role" defaultValue={u.role}>{ROLES.map((r) => <option key={r} value={r}>{r.replaceAll("_", " ")}</option>)}</select>
                    <label className="admin-check"><input type="checkbox" name="isActive" defaultChecked={u.isActive} /> Active</label>
                    <input name="password" type="password" placeholder="New password (optional)" minLength={8} />
                    <button className="admin-button secondary" type="submit">Save</button>
                  </form>
                  <form action={deleteAdminUser} className="admin-inline-form" style={{marginTop:8}}>
                    <input type="hidden" name="userId" value={u.id} />
                    <input name="confirmEmail" placeholder="Type email to delete" aria-label="Confirm email to delete" style={{minWidth:180}} />
                    <button className="admin-button secondary" type="submit">Delete user + manuscripts</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
