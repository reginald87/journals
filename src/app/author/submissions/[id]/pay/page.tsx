import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney } from "@/lib/money";
import { PaymentCheckoutForm } from "@/components/author/PaymentCheckoutForm";
import {
  PAYMENT_PROVIDERS,
  isProviderConfigured,
  isProviderSupported,
  providerLabel,
} from "@/lib/payments";
import { formatSubmissionDate } from "@/lib/submission-status";

export const metadata = {
  title: "Pay article processing charge",
};

function messageCopy(value: string | undefined) {
  switch (value) {
    case "success":
      return "Payment received. Your article has moved into production.";
    case "paid":
      return "This article processing charge has already been paid.";
    case "cancelled":
      return "Payment was cancelled. You can try again when you are ready.";
    case "failed":
      return "Payment could not be confirmed. No charge has been recorded. Try again or contact the editorial office.";
    default:
      return null;
  }
}

export default async function AuthorPaymentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; payment?: string }>;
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
      journal: true,
      payments: { orderBy: { createdAt: "desc" } },
    },
  });

  if (!submission) notFound();

  const fee = submission.journal.apcAmount;
  const paid = submission.payments.find((payment) => payment.status === "PAID");
  const processing = submission.payments.find((payment) =>
    ["INITIATED", "PROCESSING"].includes(payment.status),
  );
  const accepted = ["COPYEDITING", "PRODUCTION"].includes(submission.status);
  const currency = submission.journal.apcCurrency.toUpperCase();
  const providers = PAYMENT_PROVIDERS.map((provider) => ({
    provider,
    label: providerLabel(provider),
    supported: isProviderSupported(provider, currency),
    configured: isProviderConfigured(provider),
  }));
  const usable = providers.filter(
    (provider) => provider.supported && provider.configured,
  );
  const flash = query.error ?? messageCopy(query.payment);

  return (
    <>
      <Link
        className="author-back"
        href={`/author/submissions/${submission.id}`}
      >
        Back to submission
      </Link>

      <header className="author-detail-head">
        <div className="author-submission-meta">
          <span className="author-reference">{submission.referenceCode}</span>
          <span className="author-status neutral">
            {paid ? "Paid" : fee ? "Payment due" : "No fee"}
          </span>
        </div>
        <h1>Article processing charge.</h1>
        <p className="author-journal">{submission.journal.name}</p>
        <p className="author-status-copy">
          {submission.title}
        </p>
      </header>

      {flash ? (
        <div
          className={`author-flash ${query.error || query.payment === "failed" ? "error" : "success"}`}
          role="status"
        >
          {flash}
        </div>
      ) : null}

      <div className="author-payment-grid">
        <section className="author-panel">
          <header className="author-panel-head">
            <div>
              <p className="author-kicker">PAYMENT</p>
              <h2>{paid ? "Fee received" : "Complete payment"}</h2>
            </div>
          </header>

          {!fee ? (
            <p className="author-body-copy">
              This journal does not charge an article processing fee.
            </p>
          ) : paid ? (
            <div className="author-payment-summary">
              <p className="author-payment-amount">
                {formatMoney(paid.amount, paid.currency)}
              </p>
              <p className="author-body-copy">
                Paid via {providerLabel(paid.provider)} on{" "}
                {formatSubmissionDate(paid.paidAt ?? paid.updatedAt)}. Your
                article is in production.
              </p>
            </div>
          ) : !accepted ? (
            <p className="author-body-copy">
              Payment becomes available after the editors accept your
              manuscript. The current status is{" "}
              <b>{submission.status.replaceAll("_", " ").toLowerCase()}</b>.
            </p>
          ) : (
            <>
              <div className="author-payment-summary">
                <p className="author-payment-amount">
                  {formatMoney(fee, currency)}
                </p>
                <p className="author-body-copy">
                  {submission.journal.apcDescription ||
                    "This charge supports copyediting, production, and publication of your article."}
                </p>
              </div>

              {processing?.checkoutUrl ? (
                <p className="author-note">
                  A payment with {providerLabel(processing.provider)} is still
                  in progress.{" "}
                  <a className="author-link" href={processing.checkoutUrl}>
                    Resume checkout
                  </a>
                </p>
              ) : null}

              <PaymentCheckoutForm
                submissionId={submission.id}
                providers={usable}
              />

              <ul className="author-provider-status">
                {providers.map((provider) => (
                  <li key={provider.provider}>
                    <span>{provider.label}</span>
                    <small>
                      {!provider.supported
                        ? `Not available in ${currency}`
                        : provider.configured
                          ? "Available"
                          : "Not configured"}
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <aside>
          <section className="author-panel">
            <header className="author-panel-head">
              <div>
                <p className="author-kicker">PAYMENT RECORD</p>
                <h2>History</h2>
              </div>
            </header>
            {submission.payments.length ? (
              <ul className="author-payment-history">
                {submission.payments.map((payment) => (
                  <li key={payment.id}>
                    <div>
                      <b>{providerLabel(payment.provider)}</b>
                      <span>
                        {formatMoney(payment.amount, payment.currency)} &middot;{" "}
                        {formatSubmissionDate(payment.createdAt)}
                      </span>
                    </div>
                    <span
                      className={`author-payment-status ${payment.status.toLowerCase()}`}
                    >
                      {payment.status.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="author-empty-copy">
                No payment attempts have been recorded yet.
              </p>
            )}
            <p className="author-note">
              Reference <b>{submission.referenceCode}</b>. Contact the editorial
              office if a payment is missing or needs correction.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
