import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSubmissionAccess } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { providerLabel } from "@/lib/payments";
import { isScheduledPublication } from "@/lib/publishing";
import {
  assignReviewer,
  assignSubmissionEditor,
  postSubmissionComment,
  publishSubmission,
  recordReview,
  recordSubmissionDecision,
  saveSubmissionProduction,
  startReviewRound,
  updateSubmissionStatus,
  uploadProductionFile,
} from "@/lib/submission-actions";
import {
  SUBMISSION_STATUSES,
  formatSubmissionDate,
  submissionStatusLabel,
} from "@/lib/submission-status";
import { createManualPaymentLink, manualPublishSubmission, revokePaymentLink } from "@/lib/bulk-actions";
import { PAYMENT_CURRENCIES } from "@/lib/payments";


export const metadata: Metadata = {
  title: "Submission",
};

const DECISIONS = [
  ["ACCEPT", "Accept"],
  ["REVISE", "Request revision"],
  ["DECLINE", "Decline"],
  ["SEND_FOR_REVIEW", "Send for review"],
] as const;

const PRODUCTION_FILE_KINDS = [
  ["COPYEDIT", "Copyedit"],
  ["PRODUCTION", "Production"],
  ["SUPPLEMENTARY", "Supplementary"],
  ["OTHER", "Other"],
] as const;

function dateTimeInput(value: Date | null) {
  if (!value) return "";
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function issueLabel(issue: {
  title: string;
  volume: number | null;
  number: number | null;
  year: number;
}) {
  if (issue.title) return issue.title;
  const volume = issue.volume ? `Vol. ${issue.volume}` : null;
  const number = issue.number ? `No. ${issue.number}` : null;
  return [volume, number, issue.year].filter(Boolean).join(" · ");
}

function parseKeywords(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

export default async function AdminSubmissionPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/submissions/[id]">) {
  const { slug, id } = await params;
  const query = await searchParams;
  const { journal } = await requireSubmissionAccess(slug, id);

  const [submission, editors, issues, sections] = await Promise.all([
    db.submission.findFirst({
      where: { id, journalId: journal.id },
      include: {
        section: true,
        batch: true,
        submittedBy: true,
        assignedEditor: { select: { id: true, name: true, email: true } },
        authors: { orderBy: { sortOrder: "asc" } },
        files: {
          orderBy: { createdAt: "asc" },
          include: { uploadedBy: { select: { name: true } } },
        },
        comments: {
          orderBy: { createdAt: "asc" },
          include: { author: { select: { name: true, role: true } } },
        },
        decisions: {
          orderBy: { decidedAt: "desc" },
          include: { editor: { select: { name: true } } },
        },
        reviewRounds: {
          orderBy: { round: "desc" },
          include: {
            editor: { select: { name: true } },
            assignments: {
              orderBy: { invitedAt: "desc" },
              include: { reviewer: { select: { name: true, email: true } }, review: true },
            },
          },
        },
        payments: { orderBy: { createdAt: "desc" } },
        paymentLinks: { orderBy: { createdAt: "desc" } },
        article: true,
      },
    }),
    db.user.findMany({
      where: {
        isActive: true,
        OR: [
          { role: { in: ["SUPER_ADMIN", "PUBLISHER_ADMIN"] } },
          { memberships: { some: { journalId: journal.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } } } },
        ],
      },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: "asc" },
    }),
    db.issue.findMany({
      where: { journalId: journal.id },
      orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
      select: { id: true, title: true, volume: true, number: true, year: true },
    }),
    db.section.findMany({
      where: { journalId: journal.id },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  if (!submission) notFound();

  const keywords = parseKeywords(submission.keywords);
  const paid = submission.payments.find((payment) => payment.status === "PAID");
  const unpaidFee =
    Boolean(journal.apcAmount) && !paid && submission.status !== "DECLINED";
  const scheduled = isScheduledPublication(submission.article?.publishedAt);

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

      <div className="admin-journal-meta">
        <span>{submission.referenceCode}</span>
        <span>{submissionStatusLabel(submission.status)}</span>
        <span>Submitted {formatSubmissionDate(submission.submittedAt ?? submission.createdAt)}</span>
        {submission.batch ? <span>Batch: {submission.batch.institutionName}</span> : null}
        {unpaidFee ? <span>APC due: {formatMoney(journal.apcAmount!, journal.apcCurrency)}</span> : null}
      </div>

      <div className="admin-two-column">
        <div>
          <section className="admin-card">
            <h2>{submission.title}</h2>
            <p>
              {submission.submittedBy.name} &middot;{" "}
              {submission.submittedBy.email}
              {submission.section ? ` - ${submission.section.name}` : ""}
            </p>
            <dl className="admin-detail-list">
              <div>
                <dt>Language</dt>
                <dd>{submission.language.toUpperCase()}</dd>
              </div>
              <div>
                <dt>Authors</dt>
                <dd>{submission.authors.length}</dd>
              </div>
              <div>
                <dt>Files</dt>
                <dd>{submission.files.length}</dd>
              </div>
              <div>
                <dt>Article</dt>
                <dd>{submission.article?.status ?? "Not created"}</dd>
              </div>
            </dl>
            <h3>Abstract</h3>
            <p>{submission.abstract || "No abstract supplied."}</p>
            {keywords.length ? (
              <>
                <h3>Keywords</h3>
                <p>{keywords.join(", ")}</p>
              </>
            ) : null}
            {submission.coverLetter ? (
              <>
                <h3>Cover letter</h3>
                <p>{submission.coverLetter}</p>
              </>
            ) : null}
          </section>

          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Authors</h2>
              <span>{submission.authors.length}</span>
            </div>
            <ul className="admin-detail-list">
              {submission.authors.map((author) => (
                <li key={author.id}>
                  <b>{author.name}</b>
                  {author.isCorresponding ? " (corresponding)" : ""}
                  <br />
                  <span>
                    {author.email} &middot;{" "}
                    {author.affiliation || "No affiliation"}
                    {author.orcid ? ` - ORCID ${author.orcid}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Files</h2>
              <span>{submission.files.length}</span>
            </div>
            {submission.files.length ? (
              <ul className="admin-detail-list">
                {submission.files.map((file) => (
                  <li key={file.id}>
                    <b><a className="admin-link" href={`/api/files/${file.id}`} target="_blank" rel="noreferrer">{file.fileName}</a></b>
                    <br />
                    <span>
                      {file.kind.replaceAll("_", " ")} &middot;{" "}
                      {file.size ? Math.max(1, Math.round(file.size / 1024)) + " KB" : "File"} &middot;{" "}
                      {formatSubmissionDate(file.createdAt)}
                      {file.uploadedBy ? ` - ${file.uploadedBy.name}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-empty">No files have been uploaded.</p>
            )}
            <form action={uploadProductionFile} className="admin-form-grid" style={{ marginTop: 16 }}>
              <input type="hidden" name="journalSlug" value={journal.slug} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <div className="admin-field full">
                <label>Production file</label>
                <input name="file" type="file" required />
              </div>
              <div className="admin-field">
                <label>File kind</label>
                <select name="kind" defaultValue="PRODUCTION">
                  {PRODUCTION_FILE_KINDS.map(([value, label]) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>
              <div className="admin-form-actions">
                <button className="admin-button secondary" type="submit">Upload production file</button>
              </div>
            </form>
          </section>

          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Discussion</h2>
              <span>{submission.comments.length}</span>
            </div>
            {submission.comments.length ? (
              <div className="admin-thread">
                {submission.comments.map((comment) => (
                  <article key={comment.id} className={comment.isInternal ? "internal" : ""}>
                    <header>
                      <b>{comment.author.name}</b>
                      <span>
                        {comment.isInternal ? "Internal note" : "Author-visible"} &middot;{" "}
                        {formatSubmissionDate(comment.createdAt)}
                      </span>
                    </header>
                    <p>{comment.body}</p>
                  </article>
                ))}
              </div>
            ) : (
              <p className="admin-empty">No messages on this submission yet.</p>
            )}
            <form action={postSubmissionComment} className="admin-form-grid" style={{ marginTop: 16 }}>
              <input type="hidden" name="journalSlug" value={journal.slug} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <div className="admin-field full">
                <label>Message</label>
                <textarea name="body" required minLength={2} />
              </div>
              <div className="admin-field full">
                <label><input type="checkbox" name="internal" /> Internal note (hidden from authors)</label>
              </div>
              <div className="admin-form-actions">
                <button className="admin-button secondary" type="submit">Post message</button>
              </div>
            </form>
          </section>

          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Editorial decisions</h2>
              <span>{submission.decisions.length}</span>
            </div>
            {submission.decisions.length ? (
              <ul className="admin-detail-list">
                {submission.decisions.map((decision) => (
                  <li key={decision.id}>
                    <b>{decision.decision.replaceAll("_", " ")}</b>
                    <br />
                    <span>
                      {decision.editor.name} &middot;{" "}
                      {formatSubmissionDate(decision.decidedAt)}
                    </span>
                    {decision.comments ? <p>{decision.comments}</p> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-empty">No editorial decision recorded.</p>
            )}
          </section>

          <section className="admin-section">
            <div className="admin-section-head">
              <h2>Peer review rounds</h2>
              <span>{submission.reviewRounds.length}</span>
            </div>
            {submission.reviewRounds.length ? (
              <div className="admin-editorial-list">
                {submission.reviewRounds.map((round) => (
                  <div className="admin-card" key={round.id}>
                    <h3>Round {round.round}</h3>
                    <p>
                      {round.status} &middot; {round.editor?.name ?? "Editor"} &middot;{" "}
                      {formatSubmissionDate(round.startedAt ?? round.createdAt)}
                    </p>
                    {round.assignments.length ? (
                      <ul className="admin-detail-list">
                        {round.assignments.map((assignment) => (
                          <li key={assignment.id}>
                            <b>{assignment.reviewer.name}</b> ({assignment.reviewer.email})
                            <br />
                            <span>{assignment.status}</span>
                            {assignment.review ? (
                              <p>
                                Recommendation: {assignment.review.recommendation}
                                {assignment.review.commentsToAuthor ? <><br />Author: {assignment.review.commentsToAuthor}</> : null}
                                {assignment.review.commentsToEditor ? <><br />Editor: {assignment.review.commentsToEditor}</> : null}
                              </p>
                            ) : null}
                            <form action={recordReview} className="admin-form-grid" style={{ marginTop: 12 }}>
                              <input type="hidden" name="journalSlug" value={journal.slug} />
                              <input type="hidden" name="submissionId" value={submission.id} />
                              <input type="hidden" name="assignmentId" value={assignment.id} />
                              <div className="admin-field">
                                <label>Recommendation</label>
                                <select name="recommendation" defaultValue={assignment.review?.recommendation ?? "REVISE"}>
                                  <option value="ACCEPT">Accept</option>
                                  <option value="REVISE">Revise</option>
                                  <option value="DECLINE">Decline</option>
                                </select>
                              </div>
                              <div className="admin-field">
                                <label>Comments to author</label>
                                <textarea name="commentsToAuthor" defaultValue={assignment.review?.commentsToAuthor ?? ""} />
                              </div>
                              <div className="admin-field full">
                                <label>Comments to editor</label>
                                <textarea name="commentsToEditor" defaultValue={assignment.review?.commentsToEditor ?? ""} />
                              </div>
                              <div className="admin-form-actions">
                                <button className="admin-button secondary" type="submit">Save review</button>
                              </div>
                            </form>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="admin-empty">No reviewers assigned.</p>
                    )}
                    <form action={assignReviewer} className="admin-form-grid" style={{ marginTop: 16 }}>
                      <input type="hidden" name="journalSlug" value={journal.slug} />
                      <input type="hidden" name="submissionId" value={submission.id} />
                      <input type="hidden" name="roundId" value={round.id} />
                      <div className="admin-field">
                        <label>Reviewer name</label>
                        <input name="reviewerName" />
                      </div>
                      <div className="admin-field">
                        <label>Reviewer email</label>
                        <input name="reviewerEmail" type="email" required />
                      </div>
                      <div className="admin-form-actions">
                        <button className="admin-button secondary" type="submit">Invite reviewer</button>
                      </div>
                    </form>
                  </div>
                ))}
              </div>
            ) : (
              <p className="admin-empty">No review round started.</p>
            )}
          </section>
        </div>

        <aside>
          <form className="admin-card" action={assignSubmissionEditor}>
            <input type="hidden" name="journalSlug" value={journal.slug} />
            <input type="hidden" name="submissionId" value={submission.id} />
            <h2>Assigned editor</h2>
            <p>{submission.assignedEditor ? `${submission.assignedEditor.name} (${submission.assignedEditor.email})` : "No editor assigned."}</p>
            <div className="admin-field">
              <label htmlFor="editorId">Editor</label>
              <select id="editorId" name="editorId" defaultValue={submission.assignedEditor?.id ?? ""}>
                <option value="">Unassigned</option>
                {editors.map((editor) => (
                  <option key={editor.id} value={editor.id}>{editor.name} ({editor.email})</option>
                ))}
              </select>
            </div>
            <div className="admin-form-actions">
              <button className="admin-button secondary" type="submit">Save assignment</button>
            </div>
          </form>

          <form className="admin-card" action={updateSubmissionStatus}>
            <input type="hidden" name="journalSlug" value={journal.slug} />
            <input type="hidden" name="submissionId" value={submission.id} />
            <h2>Workflow status</h2>
            <p>Changing the status emails every author on the manuscript.</p>
            <div className="admin-field">
              <label htmlFor="status">Status</label>
              <select id="status" name="status" defaultValue={submission.status}>
                {SUBMISSION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-form-actions">
              <button className="admin-button" type="submit">
                Update status
              </button>
            </div>
          </form>

          <form className="admin-card" action={startReviewRound}>
            <input type="hidden" name="journalSlug" value={journal.slug} />
            <input type="hidden" name="submissionId" value={submission.id} />
            <h2>Peer review</h2>
            <p>Start a review round, then invite reviewers and record their recommendations.</p>
            <div className="admin-form-actions">
              <button className="admin-button secondary" type="submit">Start review round</button>
            </div>
          </form>

          <form className="admin-card" action={recordSubmissionDecision}>
            <input type="hidden" name="journalSlug" value={journal.slug} />
            <input type="hidden" name="submissionId" value={submission.id} />
            <h2>Record a decision</h2>
            <p>
              Accepting sets the submission to copyediting. If an APC is
              configured, the author is prompted to pay before production.
            </p>
            <div className="admin-field">
              <label htmlFor="decision">Decision</label>
              <select id="decision" name="decision" defaultValue="REVISE">
                {DECISIONS.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="comments">Comments to authors</label>
              <textarea id="comments" name="comments" />
            </div>
            <div className="admin-form-actions">
              <button className="admin-button" type="submit">
                Record decision
              </button>
            </div>
          </form>

          <section className="admin-card">
            <h2>Article processing charge</h2>
            {journal.apcAmount ? (
              <>
                <p>
                  {formatMoney(journal.apcAmount, journal.apcCurrency)} payable
                  after acceptance.
                </p>
                {submission.payments.length ? (
                  <ul className="admin-detail-list">
                    {submission.payments.map((payment) => (
                      <li key={payment.id}>
                        <b>
                          {providerLabel(payment.provider)} &middot;{" "}
                          {payment.status}
                        </b>
                        <br />
                        <span>
                          {formatMoney(payment.amount, payment.currency)} &middot;{" "}
                          {formatSubmissionDate(payment.createdAt)}
                          {payment.paidAt
                            ? ` - paid ${formatSubmissionDate(payment.paidAt)}`
                            : ""}
                        </span>
                        <br />
                        <span>Reference: {payment.providerReference}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="admin-empty">No payment attempts yet.</p>
                )}
              </>
            ) : (
              <p className="admin-empty">
                No fee is configured for this journal.
              </p>
            )}

            <h3 style={{ marginTop: 20 }}>Manual payment link</h3>
            <p>Create a shareable checkout link with a manually set amount (for institutional/bulk invoices).</p>
            <form action={createManualPaymentLink} className="admin-form-grid">
              <input type="hidden" name="journalSlug" value={journal.slug} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <div className="admin-field"><label>Amount</label><input name="amount" type="number" min="1" step="0.01" required placeholder="e.g. 250.00" /></div>
              <div className="admin-field">
                <label>Currency</label>
                <select name="currency" defaultValue={journal.apcCurrency || "USD"}>
                  {PAYMENT_CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="admin-field"><label>Payer name (optional)</label><input name="payerName" defaultValue={submission.batch?.contactName ?? ""} /></div>
              <div className="admin-field"><label>Payer email (optional)</label><input name="payerEmail" type="email" defaultValue={submission.batch?.contactEmail ?? ""} /></div>
              <div className="admin-field full"><label>Description (optional)</label><input name="description" defaultValue={submission.batch ? `APC for ${submission.batch.institutionName} - ${submission.referenceCode}` : `APC for ${submission.referenceCode}`} /></div>
              <div className="admin-form-actions"><button className="admin-button secondary" type="submit">Generate payment link</button></div>
            </form>

            {submission.paymentLinks?.length ? (
              <ul className="admin-detail-list" style={{ marginTop: 12 }}>
                {submission.paymentLinks.map((link) => {
                  const url = `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/pay/${link.token}`;
                  return (
                    <li key={link.id}>
                      <b>{formatMoney(link.amount, link.currency)}</b> &middot; {link.status}
                      <br /><span>{link.description || "Manual payment link"}</span>
                      <br /><span className="admin-table-sub">{url}</span>
                      <div className="admin-row-actions" style={{ marginTop: 6 }}>
                        <a className="admin-link" href={`/pay/${link.token}`} target="_blank" rel="noreferrer">Open link</a>
                        {link.status === "ACTIVE" ? (
                          <form action={revokePaymentLink}>
                            <input type="hidden" name="journalSlug" value={journal.slug} />
                            <input type="hidden" name="submissionId" value={submission.id} />
                            <input type="hidden" name="linkId" value={link.id} />
                            <button className="admin-link" type="submit">Revoke</button>
                          </form>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="admin-empty">No manual payment links yet.</p>}
          </section>

          <form className="admin-card" action={saveSubmissionProduction}>
            <input type="hidden" name="journalSlug" value={journal.slug} />
            <input type="hidden" name="submissionId" value={submission.id} />
            <h2>Production record</h2>
            <p>
              Create or update the article metadata, assign an issue, and record
              the DOI and page range before publication.
            </p>
            <div className="admin-field">
              <label htmlFor="articleStatus">Production stage</label>
              <select
                id="articleStatus"
                name="articleStatus"
                defaultValue={submission.status === "COPYEDITING" ? "COPYEDITING" : "PRODUCTION"}
              >
                <option value="COPYEDITING">Copyediting</option>
                <option value="PRODUCTION">Production</option>
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="issueId">Issue</label>
              <select id="issueId" name="issueId" defaultValue={submission.article?.issueId ?? ""}>
                <option value="">Unassigned</option>
                {issues.map((issue) => (
                  <option key={issue.id} value={issue.id}>{issueLabel(issue)}</option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="sectionId">Section</label>
              <select
                id="sectionId"
                name="sectionId"
                defaultValue={submission.article?.sectionId ?? submission.sectionId ?? ""}
              >
                <option value="">Unassigned</option>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>{section.name}</option>
                ))}
              </select>
            </div>
            <div className="admin-field">
              <label htmlFor="doi">DOI</label>
              <input id="doi" name="doi" defaultValue={submission.article?.doi ?? ""} placeholder="10.5555/..." />
            </div>
            <div className="admin-field">
              <label htmlFor="startPage">Start page</label>
              <input id="startPage" name="startPage" defaultValue={submission.article?.startPage ?? ""} />
            </div>
            <div className="admin-field">
              <label htmlFor="endPage">End page</label>
              <input id="endPage" name="endPage" defaultValue={submission.article?.endPage ?? ""} />
            </div>
            <div className="admin-field">
              <label htmlFor="license">License</label>
              <input id="license" name="license" defaultValue={submission.article?.license ?? ""} placeholder="CC BY 4.0" />
            </div>
            <div className="admin-form-actions">
              <button className="admin-button secondary" type="submit">Save production record</button>
            </div>
          </form>

          <section className="admin-card">
            <h2>Publish</h2>
            <p>
              Publishing creates or updates the public article record. Leave the
              date blank to publish now, or choose a future date to schedule it.
            </p>
            {unpaidFee ? (
              <p className="admin-note">
                The article processing charge has not been recorded as paid.
              </p>
            ) : null}
            {scheduled && submission.article ? (
              <p className="admin-note">
                Scheduled for {formatSubmissionDate(submission.article.publishedAt)}. It is not publicly visible yet; authors will be emailed by the release job when it goes live.
              </p>
            ) : null}
            <form action={publishSubmission}>
              <input type="hidden" name="journalSlug" value={journal.slug} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <div className="admin-field">
                <label htmlFor="publishedAt">Publication date and time</label>
                <input
                  id="publishedAt"
                  name="publishedAt"
                  type="datetime-local"
                  defaultValue={dateTimeInput(submission.article?.publishedAt ?? null)}
                />
                <span className="hint">Future dates schedule public release. The release job emails authors when the article goes live.</span>
              </div>
              <div className="admin-form-actions">
                <button className="admin-button" type="submit">
                  {submission.article ? "Update publication" : "Publish or schedule"}
                </button>
              </div>
            </form>
            {submission.article ? (
              <Link
                className="admin-link"
                href={`/admin/journals/${journal.slug}/articles/${submission.article.id}`}
              >
                Edit article record
              </Link>
            ) : null}
          </section>
        </aside>
      </div>
    </>
  );
}
