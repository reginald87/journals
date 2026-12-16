import type { Metadata } from "next";
import { requirePublisherAdmin } from "@/lib/admin";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ q?: string; journal?: string }> }) {
  await requirePublisherAdmin();
  const q = await searchParams;
  const term = (q.q ?? "").trim();
  const journalFilter = (q.journal ?? "").trim();

  const [journals, logs] = await Promise.all([
    db.journal.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } }),
    db.cmsAuditLog.findMany({
      where: {
        ...(journalFilter ? { journalId: journalFilter } : {}),
        ...(term ? { OR: [
          { action: { contains: term } },
          { entityType: { contains: term } },
          { summary: { contains: term } },
          { actor: { is: { name: { contains: term } } } },
          { actor: { is: { email: { contains: term } } } },
        ] } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: 200,
      include: { actor: { select: { name: true, email: true } }, journal: { select: { name: true, slug: true } } },
    }),
  ]);

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">PUBLISHER ADMIN</p>
          <h1 className="admin-title">Audit <em>log.</em></h1>
          <p className="admin-lead">Recorded admin and editorial actions. Showing the latest 200 entries.</p>
        </div>
      </header>

      <form className="admin-card" method="get">
        <div className="admin-form-grid">
          <div className="admin-field"><label htmlFor="q">Search</label><input id="q" name="q" defaultValue={term} placeholder="Action, user, summary..." /></div>
          <div className="admin-field">
            <label htmlFor="journal">Journal</label>
            <select id="journal" name="journal" defaultValue={journalFilter}>
              <option value="">All journals</option>
              {journals.map((j) => <option key={j.id} value={j.id}>{j.name}</option>)}
            </select>
          </div>
        </div>
        <div className="admin-form-actions"><button className="admin-button secondary" type="submit">Filter</button></div>
      </form>

      <section className="admin-section">
        <div className="admin-section-head"><h2>Activity</h2><span>{logs.length}</span></div>
        {logs.length ? (
          <table className="admin-table">
            <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Journal</th><th>Summary</th></tr></thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id}>
                  <td><span className="admin-table-sub">{log.createdAt.toLocaleString("en-GB")}</span></td>
                  <td><span className="admin-table-main">{log.actor?.name ?? "System"}</span><span className="admin-table-sub">{log.actor?.email ?? ""}</span></td>
                  <td><code>{log.action}</code></td>
                  <td>{log.journal?.name ?? "—"}</td>
                  <td>{log.summary}<div className="admin-table-sub">{log.entityType} · {log.entityId}</div></td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <p className="admin-empty">No audit entries found.</p>}
      </section>
    </>
  );
}
