import type { Metadata } from "next";
import Link from "next/link";
import { requireAccount } from "@/lib/auth";
import { markNotificationsRead } from "@/lib/author-actions";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { getPublisherUrl } from "@/lib/site";
import {
  formatSubmissionDate,
  submissionStatusDescription,
  submissionStatusLabel,
  submissionStatusTone,
} from "@/lib/submission-status";

export const metadata: Metadata = {
  title: "Your submissions",
};

function decisionLabel(decision: string) {
  switch (decision) {
    case "ACCEPT":
      return "Accepted";
    case "REVISE":
      return "Revision requested";
    case "DECLINE":
      return "Declined";
    case "SEND_FOR_REVIEW":
      return "Sent for review";
    default:
      return decision.replaceAll("_", " ");
  }
}

function publicBase(value: string) {
  return value === "/" ? "" : value.replace(/\/$/, "");
}

export default async function AuthorDashboardPage() {
  const user = await requireAccount();
  const [submissions, notifications, journals, publisherUrl] = await Promise.all([
    db.submission.findMany({
      where: {
        OR: [
          { submittedById: user.id },
          { authors: { some: { userId: user.id } } },
        ],
      },
      orderBy: { updatedAt: "desc" },
      include: {
        journal: {
          select: {
            name: true,
            slug: true,
            submissionEmail: true,
            contactEmail: true,
            apcAmount: true,
            apcCurrency: true,
          },
        },
        article: { select: { id: true, status: true, publishedAt: true } },
        payments: { orderBy: { createdAt: "desc" }, take: 1 },
        decisions: {
          orderBy: { decidedAt: "desc" },
          take: 1,
          select: { decision: true, decidedAt: true },
        },
        _count: { select: { authors: true, files: true } },
      },
    }),
    db.notification.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    db.journal.findMany({
      where: { isPublished: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true },
    }),
    getPublisherUrl(),
  ]);

  const base = publicBase(publisherUrl);
  const openCount = submissions.filter(
    (submission) =>
      !["PUBLISHED", "DECLINED", "WITHDRAWN"].includes(submission.status),
  ).length;
  const acceptedCount = submissions.filter((submission) =>
    ["COPYEDITING", "PRODUCTION"].includes(submission.status),
  ).length;
  const publishedCount = submissions.filter(
    (submission) => submission.status === "PUBLISHED",
  ).length;
  const unreadCount = notifications.filter(
    (notification) => !notification.readAt,
  ).length;

  return (
    <>
      <section className="author-hero">
        <p className="author-kicker">AUTHOR WORKSPACE</p>
        <h1>
          Welcome back,
          <br />
          <em>{user.name.split(" ")[0]}.</em>
        </h1>
        <p className="author-lead">
          Track every manuscript from editorial assessment and peer review
          through to publication. The editorial office sends an email at each
          stage, and the record is kept here.
        </p>
        <div className="author-summary">
          <div className="author-stat">
            <span>Active submissions</span>
            <b>{openCount}</b>
          </div>
          <div className="author-stat">
            <span>In production</span>
            <b>{acceptedCount}</b>
          </div>
          <div className="author-stat">
            <span>Published</span>
            <b>{publishedCount}</b>
          </div>
          <div className="author-stat">
            <span>Unread updates</span>
            <b>{unreadCount}</b>
          </div>
        </div>
      </section>

      <div className="author-grid">
        <section className="author-panel">
          <header className="author-panel-head">
            <div>
              <p className="author-kicker">Your manuscripts</p>
              <h2>Submissions</h2>
            </div>
            <span>
              {submissions.length} manuscript
              {submissions.length === 1 ? "" : "s"}
            </span>
          </header>

          {submissions.length ? (
            <div className="author-submissions">
              {submissions.map((submission) => {
                const latestDecision = submission.decisions[0];
                const article =
                  submission.article?.status === "PUBLISHED"
                    ? submission.article
                    : null;
                const latestPayment = submission.payments[0];
                const paid = latestPayment?.status === "PAID";
                const feeDue =
                  Boolean(submission.journal.apcAmount) &&
                  !paid &&
                  ["COPYEDITING", "PRODUCTION"].includes(submission.status);
                const journalUrl = `${base}/journals/${submission.journal.slug}`;
                const articleUrl = article
                  ? `${journalUrl}/articles/${article.id}`
                  : null;

                return (
                  <article
                    className="author-submission"
                    key={submission.id}
                  >
                    <div className="author-submission-main">
                      <div className="author-submission-meta">
                        <span className="author-reference">
                          {submission.referenceCode}
                        </span>
                        <span
                          className={`author-status ${submissionStatusTone(
                            submission.status,
                          )}`}
                        >
                          {submissionStatusLabel(submission.status)}
                        </span>
                        {feeDue ? (
                          <span className="author-status declined">
                            Fee due
                          </span>
                        ) : null}
                      </div>
                      <h3>
                        <Link
                          href={`/author/submissions/${submission.id}`}
                        >
                          {submission.title}
                        </Link>
                      </h3>
                      <p className="author-journal">
                        {submission.journal.name}
                        <span>
                          {" "}
                          · {submission._count.authors} author
                          {submission._count.authors === 1 ? "" : "s"}
                        </span>
                      </p>
                      <p className="author-status-copy">
                        {submissionStatusDescription(submission.status)}
                      </p>
                      <dl className="author-dates">
                        <div>
                          <dt>Submitted</dt>
                          <dd>
                            {formatSubmissionDate(
                              submission.submittedAt ?? submission.createdAt,
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt>Last update</dt>
                          <dd>{formatSubmissionDate(submission.updatedAt)}</dd>
                        </div>
                        {latestDecision ? (
                          <div>
                            <dt>Latest decision</dt>
                            <dd>
                              {decisionLabel(latestDecision.decision)} ·{" "}
                              {formatSubmissionDate(latestDecision.decidedAt)}
                            </dd>
                          </div>
                        ) : null}
                      </dl>
                    </div>
                    <div className="author-submission-actions">
                      {feeDue ? (
                        <Link
                          className="author-button"
                          href={`/author/submissions/${submission.id}/pay`}
                        >
                          Pay{" "}
                          {formatMoney(
                            submission.journal.apcAmount!,
                            submission.journal.apcCurrency,
                          )}
                        </Link>
                      ) : null}
                      <Link
                        className="author-button secondary"
                        href={`/author/submissions/${submission.id}`}
                      >
                        View submission
                      </Link>
                      {articleUrl ? (
                        <a
                          className="author-link"
                          href={articleUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Read published article
                        </a>
                      ) : null}
                      <a
                        className="author-link"
                        href={journalUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Journal site
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="author-empty">
              <h3>No submissions yet.</h3>
              <p>
                Choose a journal to begin a submission. You will be able to
                follow its progress here.
              </p>
              <div className="author-journal-links">
                {journals.map((journal) => (
                  <a
                    key={journal.id}
                    className="author-button"
                    href={`${base}/journals/${journal.slug}/submit`}
                  >
                    Submit to {journal.name}
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>

        <aside className="author-panel author-notifications">
          <header className="author-panel-head">
            <div>
              <p className="author-kicker">CORRESPONDENCE</p>
              <h2>Recent updates</h2>
            </div>
            {unreadCount ? (
              <form action={markNotificationsRead}>
                <button className="author-link-button" type="submit">
                  Mark all read
                </button>
              </form>
            ) : null}
          </header>

          {notifications.length ? (
            <ol className="author-notification-list">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={notification.readAt ? "" : "unread"}
                >
                  <span className="author-notification-kind">
                    {notification.kind.replaceAll(".", " · ")}
                  </span>
                  <b>{notification.subject}</b>
                  <span className="author-notification-date">
                    {formatSubmissionDate(notification.createdAt)}
                  </span>
                  {notification.submissionId ? (
                    <Link
                      className="author-link"
                      href={`/author/submissions/${notification.submissionId}`}
                    >
                      Open submission →
                    </Link>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <p className="author-empty-copy">
              Editorial updates will appear here as your submissions move
              through the publishing workflow.
            </p>
          )}

          <div className="author-help">
            <span className="author-kicker">NEED HELP?</span>
            <p>
              Contact the editorial office of the journal handling your
              submission. Each journal lists its editorial contact details on
              its site.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
