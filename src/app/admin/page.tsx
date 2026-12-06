import Link from "next/link";
import { getAccessibleJournals, requireStaff } from "@/lib/admin";
import { db } from "@/lib/db";
import { getPublisher } from "@/lib/queries";

export default async function AdminDashboardPage({
  searchParams,
}: PageProps<"/admin">) {
  const params = await searchParams;
  const user = await requireStaff();
  const journals = await getAccessibleJournals();
  const publisher = await getPublisher();
  const journalIds = journals.map((journal) => journal.id);

  const [pages, submissions, issues, publishedArticles, recentSubmissions, payments] =
    await Promise.all([
      db.journalPage.count({ where: { journalId: { in: journalIds } } }),
      db.submission.count({ where: { journalId: { in: journalIds } } }),
      db.issue.count({ where: { journalId: { in: journalIds } } }),
      db.article.count({
        where: { journalId: { in: journalIds }, status: "PUBLISHED" },
      }),
        db.submission.findMany({
          where: { journalId: { in: journalIds } },
          orderBy: { createdAt: "desc" },
          take: 6,
          include: { journal: { select: { name: true, slug: true } } },
        }),
        db.payment.findMany({
          where: { journalId: { in: journalIds } },
          orderBy: { createdAt: "desc" },
          take: 6,
          include: { journal: { select: { name: true, slug: true } } },
        }),
      ]);

  const publishedCount = journals.filter((journal) => journal.isPublished).length;

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">
            {publisher?.name ?? "Publisher CMS"} ·{" "}
            {new Date().toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </p>
          <h1 className="admin-title">
            The publishing <em>desk.</em>
          </h1>
          <p className="admin-lead">
            Welcome back, {user.name}. This workspace controls the publisher
            identity, journal settings, public content, navigation, and
            editorial information across the network.
          </p>
        </div>
        <div className="admin-actions">
          <Link className="admin-button secondary" href="/admin/journals/new">
            New journal
          </Link>
          <Link className="admin-button secondary" href="/admin/publisher">
            Publisher settings
          </Link>
          <Link className="admin-button" href="/">
            View directory ↗
          </Link>
        </div>
      </header>

      {params.error ? (
        <div className="admin-flash error" role="alert">
          {String(params.error)}
        </div>
      ) : null}

      <section className="admin-stats" aria-label="Publishing overview">
        <div className="admin-stat">
          <b>{journals.length}</b>
          <span>Journals</span>
        </div>
        <div className="admin-stat">
          <b>{publishedCount}</b>
          <span>Published</span>
        </div>
        <div className="admin-stat">
          <b>{pages}</b>
          <span>CMS pages</span>
        </div>
        <div className="admin-stat">
          <b>{submissions}</b>
          <span>Submissions</span>
        </div>
        <div className="admin-stat">
          <b>{issues}</b>
          <span>Issues</span>
        </div>
        <div className="admin-stat">
          <b>{payments.length}</b>
          <span>Payments</span>
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Journal network</h2>
          <span>
            {publishedArticles} published article
            {publishedArticles === 1 ? "" : "s"}
          </span>
        </div>
        {journals.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Journal</th>
                <th>Status</th>
                <th>Pages</th>
                <th>Submissions</th>
                <th>Issues</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {journals.map((journal) => (
                <tr key={journal.id}>
                  <td>
                    <span className="admin-table-main">{journal.name}</span>
                    <span className="admin-table-sub">
                      /{journal.slug} · {journal.subdomain}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`admin-status${journal.isPublished ? " live" : ""}`}
                    >
                      {journal.isPublished ? "Live" : "Draft"}
                    </span>
                  </td>
                  <td>{journal._count.pages}</td>
                  <td>{journal._count.submissions}</td>
                  <td>{journal._count.issues}</td>
                  <td>
                    <div className="admin-row-actions">
                      <Link
                        className="admin-link"
                        href={`/journals/${journal.slug}`}
                      >
                        View
                      </Link>
                      <Link
                        className="admin-link"
                        href={`/admin/journals/${journal.slug}`}
                      >
                        Manage
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No journals are assigned to this account yet. Ask a publisher
            administrator to add a journal membership.
          </p>
        )}
      </section>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Recent submissions</h2>
          <span>Author intake</span>
        </div>
        {recentSubmissions.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Reference</th>
                <th>Title</th>
                <th>Journal</th>
                <th>Status</th>
                <th>Received</th>
              </tr>
            </thead>
            <tbody>
              {recentSubmissions.map((submission) => (
                <tr key={submission.id}>
                  <td>
                    <span className="admin-table-sub">
                      {submission.referenceCode}
                    </span>
                  </td>
                  <td>{submission.title}</td>
                  <td>{submission.journal.name}</td>
                  <td>
                    <span className="admin-status">
                      {submission.status.replaceAll("_", " ")}
                    </span>
                  </td>
                  <td>
                    {submission.createdAt.toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No submissions have been received yet. The public submission form is
            live on each published journal site.
          </p>
        )}
      </section>
    </>
  );
}
