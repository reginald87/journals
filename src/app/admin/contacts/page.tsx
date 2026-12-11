import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/admin";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Contact messages" };

export default async function AdminContactsPage({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string; status?: string }>;
}) {
  const query = await searchParams;
  const user = await requireStaff();

  const statusFilter = query.status ? { status: String(query.status) } : {};
  const messages = await db.contactMessage.findMany({
    where: (user.role === "SUPER_ADMIN" || user.role === "PUBLISHER_ADMIN")
      ? statusFilter
      : {
          ...statusFilter,
          journal: {
            members: {
              some: { userId: user.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } },
            },
          },
        },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { journal: { select: { name: true, slug: true } } },
  });

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">CONTACT</p>
          <h1 className="admin-title">Contact <em>messages.</em></h1>
          <p className="admin-lead">Messages sent from contact forms. Open a message to reply.</p>
        </div>
      </header>

      {query.saved ? <div className="admin-flash success" role="status">{query.saved}</div> : null}
      {query.error ? <div className="admin-flash error" role="alert">{query.error}</div> : null}

      <div className="admin-card">
        <div className="admin-form-actions" style={{ marginBottom: 16 }}>
          <Link className="admin-button secondary" href="/admin/contacts">All</Link>
          <Link className="admin-button secondary" href="/admin/contacts?status=NEW">New</Link>
          <Link className="admin-button secondary" href="/admin/contacts?status=REPLIED">Replied</Link>
        </div>
        {messages.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>From</th>
                <th>Subject</th>
                <th>Journal</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {messages.map((m) => (
                <tr key={m.id}>
                  <td>{new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" }).format(m.createdAt)}</td>
                  <td>
                    <span className="admin-table-main">{m.name}</span>
                    <span className="admin-table-sub">{m.email}</span>
                  </td>
                  <td>{m.subject}</td>
                  <td>{m.journal?.name ?? "Publisher / general"}</td>
                  <td><span className={`admin-status${m.status === "NEW" ? " live" : ""}`}>{m.status}</span></td>
                  <td><Link className="admin-link" href={`/admin/contacts/${m.id}`}>Open</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">No contact messages yet.</p>
        )}
      </div>
    </>
  );
}
