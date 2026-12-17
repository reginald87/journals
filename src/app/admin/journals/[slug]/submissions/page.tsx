import type { Metadata } from "next";
import Link from "next/link";
import { isJournalManager, requireJournalAccess } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import {
  formatSubmissionDate,
  submissionStatusLabel,
} from "@/lib/submission-status";

export const metadata: Metadata = {
  title: "Submissions",
};

export default async function JournalSubmissionsPage({
  params,
  searchParams,
}: PageProps<"/admin/journals/[slug]/submissions">) {
  const { slug } = await params;
  const query = await searchParams;
  const { user, journal } = await requireJournalAccess(slug);
  const managesAll = await isJournalManager(user, journal.id);

  const [submissions, batches] = await Promise.all([db.submission.findMany({
    where: {
      journalId: journal.id,
      ...(managesAll ? {} : { assignedEditorId: user.id }),
    },
    orderBy: [{ updatedAt: "desc" }],
    include: {
      section: { select: { name: true } },
      submittedBy: { select: { name: true, email: true } },
      article: { select: { id: true, status: true } },
      batch: { select: { id: true, institutionName: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          amount: true,
          currency: true,
          status: true,
          provider: true,
          createdAt: true,
          paidAt: true,
        },
      },
      _count: { select: { authors: true, files: true } },
    },
  }),
  db.submissionBatch.findMany({
    where: { journalId: journal.id },
    orderBy: { createdAt: "desc" },
    take: 10,
    include: { _count: { select: { submissions: true } }, paymentLinks: { orderBy: { createdAt: "desc" }, take: 3 } },
  })]);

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
        Use a submission record to move it through editorial review, record a
        decision, collect the article processing charge, and publish the final
        article. Authors receive an email at each stage.
      </div>
      <div className="admin-actions" style={{ marginBottom: 16 }}>
        <Link className="admin-button secondary" href={`/admin/journals/${journal.slug}/submissions/bulk`}>Bulk institution intake</Link>
      </div>

      {batches.length ? (
        <section className="admin-section">
          <div className="admin-section-head"><h2>Recent institution batches</h2><span>{batches.length}</span></div>
          <table className="admin-table">
            <thead><tr><th>Institution</th><th>Manuscripts</th><th>Batch payment link</th><th>Create link</th></tr></thead>
            <tbody>
              {batches.map((batch) => {
                const active = batch.paymentLinks.find((l) => l.status === "ACTIVE");
                return (
                  <tr key={batch.id}>
                    <td><span className="admin-table-main">{batch.institutionName}</span><span className="admin-table-sub">{batch.contactEmail || batch.contactName || "No contact"} · {formatSubmissionDate(batch.createdAt)}</span></td>
                    <td>{batch._count.submissions}</td>
                    <td>{active ? <a className="admin-link" href={`/pay/${active.token}`} target="_blank" rel="noreferrer">{formatMoney(active.amount, active.currency)} link</a> : (batch.paymentLinks[0]?.status === "PAID" ? <span className="admin-status live">Paid</span> : <span className="admin-table-sub">None</span>)}</td>
                    <td>
                      <form action={async (formData: FormData) => { "use server"; const { createBatchPaymentLink } = await import("@/lib/bulk-actions"); await createBatchPaymentLink(formData); }} className="admin-inline-form">
                        <input type="hidden" name="journalSlug" value={journal.slug} />
                        <input type="hidden" name="batchId" value={batch.id} />
                        <input name="amount" type="number" min="1" step="0.01" placeholder="Amount" required style={{width:100}} />
                        <select name="currency" defaultValue={journal.apcCurrency || "USD"}>{["USD","NGN","GBP","EUR","GHS","KES","ZAR","CAD","AUD"].map((c)=><option key={c} value={c}>{c}</option>)}</select>
                        <button className="admin-button secondary" type="submit">Generate</button>
                      </form>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="admin-note">A batch payment link is one shared checkout for the institution (e.g. 50 manuscripts). Generating a link does not collect payment until the payer completes checkout.</p>
        </section>
      ) : null}

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>All submissions</h2>
          <span>
            {submissions.length} submission
            {submissions.length === 1 ? "" : "s"}
          </span>
        </div>

        {submissions.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Manuscript</th>
                <th>Corresponding author</th>
                <th>Status</th>
                <th>Submitted</th>
                <th>Fee</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {submissions.map((submission) => {
                const paid = submission.payments.find(
                  (payment) => payment.status === "PAID",
                );
                const latestPayment = submission.payments[0];
                return (
                  <tr key={submission.id}>
                    <td>
                      <span className="admin-table-main">
                        {submission.title}
                      </span>
                      <span className="admin-table-sub">
                        {submission.referenceCode}
                        {submission.section ? ` - ${submission.section.name}` : ""}
                        {submission.batch ? ` - Batch: ${submission.batch.institutionName}` : ""}
                        {` - ${submission._count.authors} author${submission._count.authors === 1 ? "" : "s"}`}
                        {` - ${submission._count.files} file${submission._count.files === 1 ? "" : "s"}`}
                      </span>
                    </td>
                    <td>
                      <span className="admin-table-main">
                        {submission.submittedBy.name}
                      </span>
                      <span className="admin-table-sub">
                        {submission.submittedBy.email}
                      </span>
                    </td>
                    <td>
                      <span className="admin-status">
                        {submissionStatusLabel(submission.status)}
                      </span>
                    </td>
                    <td>
                      {formatSubmissionDate(
                        submission.submittedAt ?? submission.createdAt,
                      )}
                    </td>
                    <td>
                      {journal.apcAmount ? (
                        paid ? (
                          <span className="admin-status live">Paid</span>
                        ) : latestPayment &&
                          ["PROCESSING", "INITIATED"].includes(
                            latestPayment.status,
                          ) ? (
                          <span className="admin-status">
                            {latestPayment.status.toLowerCase()}
                          </span>
                        ) : (
                          <span className="admin-status">
                            {formatMoney(
                              journal.apcAmount,
                              journal.apcCurrency,
                            )}{" "}
                            due
                          </span>
                        )
                      ) : (
                        "None"
                      )}
                    </td>
                    <td>
                      <Link
                        className="admin-link"
                        href={`/admin/journals/${journal.slug}/submissions/${submission.id}`}
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">
            No manuscripts have been submitted to this journal yet.
          </p>
        )}
      </section>
    </>
  );
}
