import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireJournalAccess } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { providerLabel } from "@/lib/payments";
import {
  publishSubmission,
  recordSubmissionDecision,
  updateSubmissionStatus,
} from "@/lib/submission-actions";
import {
  SUBMISSION_STATUSES,
  formatSubmissionDate,
  submissionStatusLabel,
} from "@/lib/submission-status";

export const metadata: Metadata = {
  title: "Submission",
};

const DECISIONS = [
  ["ACCEPT", "Accept"],
  ["REVISE", "Request revision"],
  ["DECLINE", "Decline"],
  ["SEND_FOR_REVIEW", "Send for review"],
] as const;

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
  const { journal } = await requireJournalAccess(slug);

  const submission = await db.submission.findFirst({
    where: { id, journalId: journal.id },
    include: {
      section: true,
      submittedBy: true,
      authors: { orderBy: { sortOrder: "asc" } },
      files: { orderBy: { createdAt: "asc" } },
      decisions: {
        orderBy: { decidedAt: "desc" },
        include: { editor: { select: { name: true } } },
      },
      payments: { orderBy: { createdAt: "desc" } },
      article: true,
    },
  });

  if (!submission) notFound();

  const keywords = parseKeywords(submission.keywords);
  const paid = submission.payments.find((payment) => payment.status === "PAID");
  const unpaidFee =
    Boolean(journal.apcAmount) && !paid && submission.status !== "DECLINED";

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
        <span>
          Submitted{" "}
          {formatSubmissionDate(submission.submittedAt ?? submission.createdAt)}
        </span>
        {unpaidFee ? (
          <span>
            APC due: {formatMoney(journal.apcAmount!, journal.apcCurrency)}
          </span>
        ) : null}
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
                    <b>{file.fileName}</b>
                    <br />
                    <span>
                      {file.kind} &middot; {file.storageKey}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="admin-empty">No files have been uploaded.</p>
            )}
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
        </div>

        <aside>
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
          </section>

          <section className="admin-card">
            <h2>Publish</h2>
            <p>
              Publishing creates or updates the public article record and emails
              the article link to every author.
            </p>
            {unpaidFee ? (
              <p className="admin-note">
                The article processing charge has not been recorded as paid.
              </p>
            ) : null}
            <form action={publishSubmission}>
              <input type="hidden" name="journalSlug" value={journal.slug} />
              <input type="hidden" name="submissionId" value={submission.id} />
              <div className="admin-form-actions">
                <button className="admin-button" type="submit">
                  {submission.article ? "Update published article" : "Publish article"}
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
