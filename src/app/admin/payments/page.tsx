import type { Metadata } from "next";
import { getAccessibleJournals, requireStaff } from "@/lib/admin";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { providerLabel } from "@/lib/payments";
import { getPublisher } from "@/lib/queries";
import { formatSubmissionDate } from "@/lib/submission-status";

export const metadata: Metadata = {
  title: "Payments",
};

export default async function AdminPaymentsPage() {
  await requireStaff();
  const journals = await getAccessibleJournals();
  const publisher = await getPublisher();
  const journalIds = journals.map((journal) => journal.id);

  const payments = await db.payment.findMany({
    where: { journalId: { in: journalIds } },
    orderBy: { createdAt: "desc" },
    include: {
      journal: { select: { name: true, slug: true } },
      submission: { select: { referenceCode: true, title: true } },
    },
  });

  const paid = payments.filter((payment) => payment.status === "PAID");
  const pending = payments.filter((payment) =>
    ["INITIATED", "PROCESSING"].includes(payment.status),
  );
  const failed = payments.filter((payment) =>
    ["FAILED", "CANCELLED"].includes(payment.status),
  );

  return (
    <>
      <header className="admin-page-head">
        <div>
          <p className="admin-kicker">
            {publisher?.name ?? "Publisher CMS"} � PAYMENTS
          </p>
          <h1 className="admin-title">
            Payment <em>records.</em>
          </h1>
          <p className="admin-lead">
            Payment attempts, article processing charges, and provider outcomes
            for the journals accessible to this account.
          </p>
        </div>
        <div className="admin-actions">
          <span className="admin-button secondary">CMS</span>
        </div>
      </header>

      <section className="admin-stats" aria-label="Payment overview">
        <div className="admin-stat">
          <b>{payments.length}</b>
          <span>Attempts</span>
        </div>
        <div className="admin-stat">
          <b>{paid.length}</b>
          <span>Successful</span>
        </div>
        <div className="admin-stat">
          <b>{pending.length}</b>
          <span>Pending</span>
        </div>
        <div className="admin-stat">
          <b>{failed.length}</b>
          <span>Failed</span>
        </div>
      </section>

      <section className="admin-section">
        <div className="admin-section-head">
          <h2>Payment records</h2>
          <span>
            {payments.length} payment
            {payments.length === 1 ? "" : "s"}
          </span>
        </div>
        {payments.length ? (
          <table className="admin-table">
            <thead>
              <tr>
                <th>Submission</th>
                <th>Journal</th>
                <th>Provider</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Created</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>
                    <span className="admin-table-main">{payment.submission?.title ?? "Untitled"}</span>
                    <span className="admin-table-sub">
                      {payment.submission?.referenceCode}
                    </span>
                  </td>
                  <td>{payment.journal.name}</td>
                  <td>{providerLabel(payment.provider)}</td>
                  <td>{formatMoney(payment.amount, payment.currency)}</td>
                  <td>
                    <span
                      className={`admin-status${payment.status === "PAID" ? " live" : ""}`}
                    >
                      {payment.status}
                    </span>
                  </td>
                  <td>{formatSubmissionDate(payment.createdAt)}</td>
                  <td>
                    <span className="sr-only">Actions</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="admin-empty">No payment attempts have been recorded yet.</p>
        )}
      </section>
    </>
  );
}
