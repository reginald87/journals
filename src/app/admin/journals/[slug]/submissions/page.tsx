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

  const submissions = await db.submission.findMany({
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

      <div className="admin-note">
        Use a submission record to move it through editorial review, record a
        decision, collect the article processing charge, and publish the final
        article. Authors receive an email at each stage.
      </div>
      <div className="admin-actions" style={{ marginBottom: 16 }}>
        <Link className="admin-button secondary" href={`/admin/journals/${journal.slug}/submissions/bulk`}>Bulk institution intake</Link>
      </div>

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
