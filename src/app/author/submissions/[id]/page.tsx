import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { providerLabel } from "@/lib/payments";
import { isPubliclyVisible } from "@/lib/publishing";
import { getPublisherUrl } from "@/lib/site";
import {
  formatSubmissionDate,
  submissionStatusDescription,
  submissionStatusLabel,
  submissionStatusTone,
} from "@/lib/submission-status";
import { postSubmissionComment, submitRevision } from "@/lib/submission-actions";

function parseKeywords(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

function publicBase(value: string) {
  return value === "/" ? "" : value.replace(/\/$/, "");
}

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

export default async function AuthorSubmissionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ payment?: string; saved?: string; error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireAccount();

  const submission = await db.submission.findFirst({
    where: {
      id,
      OR: [
        { submittedById: user.id },
        { authors: { some: { userId: user.id } } },
      ],
    },
    include: {
      journal: {
        include: { publisher: { select: { name: true } } },
      },
      section: true,
      authors: { orderBy: { sortOrder: "asc" } },
      suggestedReviewers: { orderBy: { sortOrder: "asc" } },
      article: true,
      payments: { orderBy: { createdAt: "desc" } },
      decisions: {
        orderBy: { decidedAt: "desc" },
        include: { editor: { select: { name: true } } },
      },
      files: { orderBy: { createdAt: "desc" } },
      comments: {
        where: { isInternal: false },
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, role: true } } },
      },
    },
  });

  if (!submission) notFound();

  const notifications = await db.notification.findMany({
    where: { submissionId: submission.id, userId: user.id },
    orderBy: { createdAt: "asc" },
  });

  const publisherUrl = await getPublisherUrl();
  const base = publicBase(publisherUrl);
  const journalUrl = `${base}/journals/${submission.journal.slug}`;
  const articleScheduled =
    submission.article?.status === "PUBLISHED" &&
    !isPubliclyVisible(submission.article.publishedAt);
  const article =
    submission.article?.status === "PUBLISHED" && !articleScheduled
      ? submission.article
      : null;
  const keywords = parseKeywords(submission.keywords);
  const latestDecision = submission.decisions[0];
  const paid = submission.payments.find((payment) => payment.status === "PAID");
  const canRevise = ["REVISION_REQUESTED", "RESUBMITTED"].includes(submission.status);
  const latestFiles = submission.files;
  const feeDue =
    Boolean(submission.journal.apcAmount) &&
    !paid &&
    ["COPYEDITING", "PRODUCTION"].includes(submission.status);

  return (
    <>
      <Link className="author-back" href="/author">
        Back to your submissions
      </Link>

      {query.payment === "success" || query.payment === "paid" ? (
        <div className="author-flash success" role="status">
          Payment received. Your article has moved into production.
        </div>
      ) : null}
      {query.payment === "failed" || query.payment === "cancelled" ? (
        <div className="author-flash error" role="status">
          {query.payment === "cancelled"
            ? "Payment was cancelled. You can try again from the payment page."
            : "Payment could not be confirmed. No charge has been recorded."}
        </div>
      ) : null}
      {query.saved ? (
        <div className="author-flash success" role="status">
          {query.saved}
        </div>
      ) : null}
      {query.error ? (
        <div className="author-flash error" role="alert">
          {query.error}
        </div>
      ) : null}
      {articleScheduled && submission.article?.publishedAt ? (
        <div className="author-flash success" role="status">
          Your article is scheduled for publication on{" "}
          {formatSubmissionDate(submission.article.publishedAt)}.
        </div>
      ) : null}

      <header className="author-detail-head">
        <div className="author-submission-meta">
          <span className="author-reference">{submission.referenceCode}</span>
          <span
            className={`author-status ${submissionStatusTone(submission.status)}`}
          >
            {articleScheduled ? "Scheduled" : submissionStatusLabel(submission.status)}
          </span>
        </div>
        <h1>{submission.title}</h1>
        <p className="author-journal">
          {submission.journal.name}
          {submission.section ? ` · ${submission.section.name}` : ""}
        </p>
        <p className="author-status-copy">
          {articleScheduled
            ? "The article has been accepted and is waiting for its scheduled release. You will receive an email when it goes live."
            : submissionStatusDescription(submission.status)}
        </p>
        <div className="author-detail-actions">
          <a className="author-button" href={journalUrl} target="_blank" rel="noreferrer">
            View journal site ↗
          </a>
          {feeDue ? (
            <Link
              className="author-button"
              href={`/author/submissions/${submission.id}/pay`}
            >
              Pay {formatMoney(submission.journal.apcAmount!, submission.journal.apcCurrency)}
            </Link>
          ) : null}
          {article ? (
            <a
              className="author-button secondary"
              href={`${journalUrl}/articles/${article.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Read published article
            </a>
          ) : null}
          {submission.journal.contactEmail ? (
            <a
              className="author-link"
              href={`mailto:${submission.journal.contactEmail}?subject=${encodeURIComponent(
                `${submission.referenceCode} — ${submission.title}`,
              )}`}
            >
              Contact the editorial office
            </a>
          ) : null}
        </div>
      </header>

      <div className="author-detail-grid">
        <div>
          {canRevise ? (
            <section className="author-panel">
              <header className="author-panel-head">
                <div>
                  <p className="author-kicker">REVISION</p>
                  <h2>{submission.status === "REVISION_REQUESTED" ? "Submit a revision" : "Revision submitted"}</h2>
                </div>
              </header>
              <p className="author-note">Upload a revised manuscript and respond to the editorial request. The editorial team will be notified.</p>
              <form action={submitRevision} className="author-form" style={{ marginTop: 16 }}>
                <input type="hidden" name="submissionId" value={submission.id} />
                <label className="author-field"><span>Title</span><input name="title" defaultValue={submission.title} required minLength={5} /></label>
                <label className="author-field"><span>Abstract</span><textarea name="abstract" defaultValue={submission.abstract} required minLength={50} rows={8} /></label>
                <label className="author-field"><span>Response to editors/reviewers</span><textarea name="response" rows={5} placeholder="Summarize the changes you made..." /></label>
                <label className="author-field"><span>Revised manuscript (PDF or Word)</span><input name="manuscript" type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" /></label>
                <button className="author-button" type="submit">Submit revision</button>
              </form>
            </section>
          ) : null}

          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">DISCUSSION</p>
                <h2>Editorial thread</h2>
              </div>
              <span>{submission.comments.length} message{submission.comments.length === 1 ? "" : "s"}</span>
            </header>
            {submission.comments.length ? (
              <div className="author-thread">
                {submission.comments.map((comment) => (
                  <article key={comment.id} className={comment.author.role === "AUTHOR" ? "from-author" : "from-editor"}>
                    <header>
                      <b>{comment.author.name}</b>
                      <span>{formatSubmissionDate(comment.createdAt)}</span>
                    </header>
                    <p>{comment.body}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="author-note">No messages yet. Use this thread to ask the editorial office a question or send a revision note.</p>
            )}
            <form action={postSubmissionComment} className="author-form" style={{ marginTop: 18 }}>
              <input type="hidden" name="submissionId" value={submission.id} />
              <label className="author-field">
                <span>Message</span>
                <textarea name="body" rows={4} required minLength={2} placeholder="Write a message to the editorial office..." />
              </label>
              <button className="author-button" type="submit">Post message</button>
            </form>
          </section>

          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">MANUSCRIPT</p>
                <h2>Submission details</h2>
              </div>
            </header>
            <dl className="author-detail-facts">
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
              <div>
                <dt>Language</dt>
                <dd>{submission.language.toUpperCase()}</dd>
              </div>
              <div>
                <dt>Files</dt>
                <dd>
                  {submission.article
                    ? "Managed by the production team"
                    : "Requested by the editorial office"}
                </dd>
              </div>
            </dl>

            <h3 className="author-subhead">Abstract</h3>
            <p className="author-body-copy">{submission.abstract}</p>

            {latestFiles.length ? (
              <>
                <h3 className="author-subhead">Files</h3>
                <ul className="author-people">
                  {latestFiles.map((file) => (
                    <li key={file.id}>
                      <b><a className="author-link" href={`/api/files/${file.id}`} target="_blank" rel="noreferrer">{file.fileName}</a></b>
                      <small>{file.kind.replaceAll("_", " ")} · {file.size ? `${Math.max(1, Math.round(file.size / 1024))} KB · ` : ""}{formatSubmissionDate(file.createdAt)}</small>
                    </li>
                  ))}
                </ul>
              </>
            ) : null}

            {keywords.length ? (
              <>
                <h3 className="author-subhead">Keywords</h3>
                <p className="author-body-copy">{keywords.join(" · ")}</p>
              </>
            ) : null}

            {submission.coverLetter ? (
              <>
                <h3 className="author-subhead">Cover letter</h3>
                <p className="author-body-copy">{submission.coverLetter}</p>
              </>
            ) : null}
          </section>

          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">AUTHORSHIP</p>
                <h2>Authors</h2>
              </div>
              <span>
                {submission.authors.length} author
                {submission.authors.length === 1 ? "" : "s"}
              </span>
            </header>
            <ul className="author-people">
              {submission.authors.map((author) => (
                <li key={author.id}>
                  <b>{author.name}</b>
                  {author.isCorresponding ? (
                    <span className="author-chip">Corresponding</span>
                  ) : null}
                  <span>
                    {author.affiliation || "Affiliation not supplied"}
                    {author.orcid ? ` · ORCID ${author.orcid}` : ""}
                  </span>
                  <small>{author.email}</small>
                </li>
              ))}
            </ul>
          </section>

          {submission.decisions.length ? (
            <section className="author-panel">
              <header className="author-panel-head">
                <div>
                  <p className="author-kicker">EDITORIAL RECORD</p>
                  <h2>Decisions</h2>
                </div>
              </header>
              <div className="author-decisions">
                {submission.decisions.map((decision) => (
                  <article key={decision.id}>
                    <div>
                      <b>{decisionLabel(decision.decision)}</b>
                      <span>
                        {formatSubmissionDate(decision.decidedAt)} ·{" "}
                        {decision.editor.name}
                      </span>
                    </div>
                    {decision.comments ? <p>{decision.comments}</p> : null}
                  </article>
                ))}
              </div>
            </section>
          ) : null}

          {submission.suggestedReviewers.length ? (
            <section className="author-panel">
              <header className="author-panel-head">
                <div>
                  <p className="author-kicker">SUGGESTIONS</p>
                  <h2>Suggested reviewers</h2>
                </div>
              </header>
              <p className="author-note">
                Reviewer suggestions are recommendations only. Editors select
                reviewers and make every editorial decision.
              </p>
              <ul className="author-people">
                {submission.suggestedReviewers.map((reviewer) => (
                  <li key={reviewer.id}>
                    <b>{reviewer.name}</b>
                    <span>
                      {reviewer.affiliation || "Affiliation not supplied"}
                    </span>
                    <small>{reviewer.email}</small>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside>
          {submission.journal.apcAmount ? (
            <section className="author-panel author-payment-panel">
              <header className="author-panel-head">
                <div>
                  <p className="author-kicker">Article processing charge</p>
                  <h2>{paid ? "Paid" : feeDue ? "Payment due" : "Fee"}</h2>
                </div>
              </header>
              <p className="author-payment-amount">
                {formatMoney(
                  paid?.amount ?? submission.journal.apcAmount,
                  paid?.currency ?? submission.journal.apcCurrency,
                )}
              </p>
              {paid ? (
                <p className="author-note">
                  Paid via {providerLabel(paid.provider)} on{" "}
                  {formatSubmissionDate(paid.paidAt ?? paid.updatedAt)}.
                </p>
              ) : feeDue ? (
                <>
                  <p className="author-note">
                    The editors have accepted this manuscript. Complete the
                    article processing charge to move into production.
                  </p>
                  <Link
                    className="author-button"
                    href={`/author/submissions/${submission.id}/pay`}
                  >
                    Pay securely
                  </Link>
                </>
              ) : (
                <p className="author-note">
                  This fee becomes payable if the editors accept the
                  manuscript.
                </p>
              )}
            </section>
          ) : null}

          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">WORKFLOW</p>
                <h2>Progress</h2>
              </div>
            </header>
            <ol className="author-timeline">
              {notifications.length ? (
                notifications.map((notification) => (
                  <li key={notification.id}>
                    <span className="author-timeline-dot" />
                    <div>
                      <b>{notification.subject.split(" — ")[0]}</b>
                      <span>
                        {formatSubmissionDate(notification.createdAt)}
                      </span>
                    </div>
                  </li>
                ))
              ) : (
                <li>
                  <span className="author-timeline-dot" />
                  <div>
                    <b>
                      {articleScheduled
                        ? "Scheduled for publication"
                        : submissionStatusLabel(submission.status)}
                    </b>
                    <span>
                      {formatSubmissionDate(
                        submission.submittedAt ?? submission.createdAt,
                      )}
                    </span>
                  </div>
                </li>
              )}
            </ol>
            {latestDecision ? (
              <p className="author-note">
                Latest decision: {decisionLabel(latestDecision.decision)} on{" "}
                {formatSubmissionDate(latestDecision.decidedAt)}.
              </p>
            ) : null}
          </section>

          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">EDITORIAL OFFICE</p>
                <h2>Contact</h2>
              </div>
            </header>
            <p className="author-body-copy">
              {submission.journal.contactEmail ??
                submission.journal.submissionEmail ??
                "Contact details are managed by the journal."}
            </p>
            <p className="author-note">
              Quote your reference{" "}
              <b>{submission.referenceCode}</b> in all correspondence.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
