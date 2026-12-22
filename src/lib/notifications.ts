import { type DecisionType, type SubmissionStatus } from "@prisma/client";
import { db } from "./db";
import { sendEmail } from "./email";
import { formatMoney } from "./money";
import { getPublisherUrl } from "./site";

type NotificationJournal = {
  id: string;
  name: string;
  slug: string;
  contactEmail: string | null;
  submissionEmail: string | null;
  apcAmount: number | null;
  apcCurrency: string;
  publisher: { name: string };
};

type NotificationAuthor = {
  userId: string | null;
  name: string;
  email: string;
};

export type NotificationSubmission = {
  id: string;
  referenceCode: string;
  title: string;
  status: SubmissionStatus;
  journal: NotificationJournal;
  submittedBy: { id: string; name: string; email: string };
  authors: NotificationAuthor[];
};

type Recipient = {
  email: string;
  name: string;
  userId: string | null;
};

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function publicBaseUrl() {
  return (
    process.env.NEXT_PUBLIC_SITE_URL ??
    process.env.APP_URL ??
    ""
  ).replace(/\/$/, "");
}

async function siteBaseUrl() {
  const explicit = publicBaseUrl();
  if (explicit) return explicit;
  try {
    const publisherUrl = await getPublisherUrl();
    return publisherUrl === "/" ? "" : publisherUrl.replace(/\/$/, "");
  } catch {
    return "";
  }
}

async function journalUrl(journal: NotificationJournal) {
  const base = await siteBaseUrl();
  return `${base}/journals/${journal.slug}`;
}

function emailLayout(input: {
  journalName: string;
  publisherName: string;
  body: string;
}) {
  return `<!doctype html>
<html>
  <body style="margin:0;background:#f7f8fa;color:#172b4d;font-family:Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f8fa;padding:32px 16px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#ffffff;border:1px solid #e1e5ec;">
            <tr>
              <td style="padding:22px 30px;border-bottom:4px solid #172b4d;">
                <div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#5a6778;">
                  ${escapeHtml(input.publisherName)}
                </div>
                <div style="font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.2;margin-top:6px;">
                  ${escapeHtml(input.journalName)}
                </div>
              </td>
            </tr>
            <tr>
              <td style="padding:30px;font-size:15px;line-height:1.65;">
                ${input.body}
              </td>
            </tr>
            <tr>
              <td style="padding:18px 30px;border-top:1px solid #e1e5ec;font-size:11px;line-height:1.6;color:#5a6778;">
                This message was sent by ${escapeHtml(input.journalName)} through the
                Integris Scholarly Publications platform.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function actionButton(label: string, url: string) {
  return `<p style="margin:24px 0;"><a href="${escapeHtml(url)}" style="display:inline-block;background:#172b4d;color:#ffffff;padding:13px 22px;text-decoration:none;font-size:13px;font-weight:bold;">${escapeHtml(label)}</a></p>`;
}

function detailRows(rows: { label: string; value: string }[]) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0;font-size:13px;line-height:1.6;border-top:1px solid #e1e5ec;">${rows
    .map(
      (row) =>
        `<tr><td style="padding:8px 20px 8px 0;color:#5a6778;white-space:nowrap;">${escapeHtml(row.label)}</td><td style="padding:8px 0;">${escapeHtml(row.value)}</td></tr>`,
    )
    .join("")}</table>`;
}

function stageCopy(status: SubmissionStatus) {
  switch (status) {
    case "SUBMITTED":
      return {
        subject: "Manuscript received",
        headline: "Your manuscript has been received.",
        intro:
          "Thank you for submitting your work. The editorial office has recorded your manuscript and will contact you as it moves through the publishing workflow.",
        action: "Open your author dashboard",
      };
    case "EDITORIAL_REVIEW":
      return {
        subject: "Manuscript under editorial assessment",
        headline: "Your manuscript is with the editors.",
        intro:
          "Your manuscript is now being assessed by the editorial team. You do not need to take any action at this stage.",
        action: "Track this submission",
      };
    case "UNDER_REVIEW":
      return {
        subject: "Manuscript under peer review",
        headline: "Your manuscript is under review.",
        intro:
          "Reviewers have been invited and your manuscript is now in peer review. The editorial office will contact you when a decision is available.",
        action: "Track this submission",
      };
    case "REVISION_REQUESTED":
      return {
        subject: "Revision requested",
        headline: "The editors have requested a revision.",
        intro:
          "Your manuscript has completed its current review round. Please open your author dashboard for the editorial office's guidance and next steps.",
        action: "View the request",
      };
    case "RESUBMITTED":
      return {
        subject: "Revision received",
        headline: "Your revised manuscript has been received.",
        intro:
          "The editorial office has received your revised files and will continue handling the submission.",
        action: "Track this submission",
      };
    case "COPYEDITING":
      return {
        subject: "Manuscript accepted — copyediting",
        headline: "Your manuscript has been accepted.",
        intro:
          "We are pleased to let you know that your manuscript has been accepted and is now in copyediting. The editorial office will contact you if any final details are needed.",
        action: "Open your author dashboard",
      };
    case "PRODUCTION":
      return {
        subject: "Manuscript accepted — production",
        headline: "Your manuscript has been accepted.",
        intro:
          "Your manuscript has moved into production. The editorial office will share publication details as they are finalised.",
        action: "Open your author dashboard",
      };
    case "PUBLISHED":
      return {
        subject: "Your article is published",
        headline: "Your article has been published.",
        intro:
          "Your article is now live on the journal site. Thank you for publishing with us.",
        action: "Read the published article",
      };
    case "DECLINED":
      return {
        subject: "Editorial decision",
        headline: "The editors have reached a decision.",
        intro:
          "The editorial team has completed its assessment of your manuscript. The decision and any comments from the editors are available in your author dashboard.",
        action: "View the decision",
      };
    case "WITHDRAWN":
      return {
        subject: "Submission withdrawn",
        headline: "Your submission has been withdrawn.",
        intro:
          "This submission is now marked as withdrawn. Contact the editorial office if this was not expected.",
        action: "Open your author dashboard",
      };
    default:
      return {
        subject: "Submission update",
        headline: "Your submission has been updated.",
        intro:
          "There is a new update on your submission. Open your author dashboard for the latest status.",
        action: "Open your author dashboard",
      };
  }
}

function decisionCopy(decision: DecisionType) {
  switch (decision) {
    case "ACCEPT":
      return {
        subject: "Manuscript accepted",
        headline: "Your manuscript has been accepted.",
        intro:
          "We are pleased to let you know that the editors have accepted your manuscript. The editorial office will be in touch with the next production steps.",
        action: "Open your author dashboard",
      };
    case "REVISE":
      return {
        subject: "Revision requested",
        headline: "The editors have requested a revision.",
        intro:
          "The editors would like you to revise your manuscript. The decision and comments are available in your author dashboard.",
        action: "View the request",
      };
    case "DECLINE":
      return {
        subject: "Editorial decision",
        headline: "The editors have reached a decision.",
        intro:
          "The editors have completed their assessment and were unable to accept your manuscript for publication. Their comments are available in your author dashboard.",
        action: "View the decision",
      };
    default:
      return {
        subject: "Editorial decision",
        headline: "A new editorial decision has been recorded.",
        intro:
          "Open your author dashboard to read the latest editorial decision.",
        action: "Open your author dashboard",
      };
  }
}

function recipientsFor(submission: NotificationSubmission) {
  const recipients = new Map<string, Recipient>();
  const submitter = submission.submittedBy;

  recipients.set(submitter.email.toLowerCase(), {
    email: submitter.email,
    name: submitter.name,
    userId: submitter.id,
  });

  for (const author of submission.authors) {
    const email = author.email?.trim().toLowerCase();
    if (!email) continue;
    const existing = recipients.get(email);
    recipients.set(email, {
      email: author.email,
      name: author.name || existing?.name || email,
      userId:
        author.userId ??
        existing?.userId ??
        (email === submitter.email.toLowerCase() ? submitter.id : null),
    });
  }

  return [...recipients.values()];
}

async function deliver(input: {
  submission: NotificationSubmission;
  recipient: Recipient;
  kind: string;
  subject: string;
  intro: string;
  headline: string;
  actionLabel: string;
  actionUrl: string;
  extraRows?: { label: string; value: string }[];
}) {
  const { submission, recipient } = input;
  const journalName = submission.journal.name;
  const publisherName = submission.journal.publisher.name;
  const text = [
    `Dear ${recipient.name},`,
    "",
    input.intro,
    "",
    `Manuscript: ${submission.title}`,
    `Reference: ${submission.referenceCode}`,
    `Journal: ${journalName}`,
    "",
    `${input.actionLabel}: ${input.actionUrl}`,
    "",
    "You are receiving this message because you are listed as an author on this submission.",
    publisherName,
  ].join("\n");

  const rows = [
    { label: "Manuscript", value: submission.title },
    { label: "Reference", value: submission.referenceCode },
    { label: "Journal", value: journalName },
    ...(input.extraRows ?? []),
  ];

  const html = emailLayout({
    journalName,
    publisherName,
    body: `
      <p style="margin:0 0 14px;">Dear ${escapeHtml(recipient.name)},</p>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;margin:0 0 14px;font-weight:normal;">
        ${escapeHtml(input.headline)}
      </h1>
      <p style="margin:0;">${escapeHtml(input.intro)}</p>
      ${detailRows(rows)}
      ${actionButton(input.actionLabel, input.actionUrl)}
      <p style="margin:0;color:#5a6778;font-size:12px;">
        You are receiving this message because you are listed as an author on this submission.
      </p>
    `,
  });

  const record = await db.notification.create({
    data: {
      userId: recipient.userId,
      journalId: submission.journal.id,
      submissionId: submission.id,
      recipientEmail: recipient.email,
      kind: input.kind,
      subject: `${input.subject} — ${journalName}`,
      body: text,
    },
  });

  const result = await sendEmail({
    to: recipient.email,
    subject: record.subject,
    text,
    html,
    replyTo:
      submission.journal.contactEmail ??
      submission.journal.submissionEmail ??
      undefined,
  });

  await db.notification.update({
    where: { id: record.id },
    data: {
      provider: result.provider,
      status: result.sent ? "SENT" : "FAILED",
      error: result.error ?? null,
      sentAt: result.sent ? new Date() : null,
    },
  });
}

export async function notifyAccountCreated(user: {
  id: string;
  name: string;
  email: string;
  passwordWasSet?: boolean;
}) {
  const base = await siteBaseUrl();
  const dashboardUrl = `${base}/author`;
  const publisherName = "Integris Scholarly Publications";
  const subject = "Your account is ready";
  const text = [
    `Dear ${user.name},`,
    "",
    "An account has been created for you on the Integris Scholarly Publications platform.",
    "Use it to track your submissions, read editorial updates, and follow your articles through to publication.",
    "",
    `Open your dashboard: ${dashboardUrl}`,
    "",
    publisherName,
  ].join("\n");

  const html = emailLayout({
    journalName: "Author dashboard",
    publisherName,
    body: `
      <p style="margin:0 0 14px;">Dear ${escapeHtml(user.name)},</p>
      <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;margin:0 0 14px;font-weight:normal;">
        Your account is ready.
      </h1>
      <p style="margin:0;">
        An account has been created for you on the Integris Scholarly
        Publications platform. Use it to track your submissions, read editorial
        updates, and follow your articles through to publication.
      </p>
      ${actionButton("Open your dashboard", dashboardUrl)}
    `,
  });

  const record = await db.notification.create({
    data: {
      userId: user.id,
      recipientEmail: user.email,
      kind: "account.created",
      subject,
      body: text,
    },
  });

  const result = await sendEmail({
    to: user.email,
    subject,
    text,
    html,
  });

  await db.notification.update({
    where: { id: record.id },
    data: {
      provider: result.provider,
      status: result.sent ? "SENT" : "FAILED",
      error: result.error ?? null,
      sentAt: result.sent ? new Date() : null,
    },
  });
}

function apcRows(journal: NotificationJournal) {
  if (!journal.apcAmount) return [];
  return [
    {
      label: "Article processing charge",
      value: formatMoney(journal.apcAmount, journal.apcCurrency),
    },
  ];
}

export async function notifySubmissionStatus(
  submission: NotificationSubmission,
  status: SubmissionStatus,
  options: { articleId?: string } = {},
) {
  const copy = stageCopy(status);
  const base = await journalUrl(submission.journal);
  const actionUrl =
    status === "PUBLISHED" && options.articleId
      ? `${base}/articles/${options.articleId}`
      : status === "COPYEDITING" || status === "PRODUCTION"
        ? `${await siteBaseUrl()}/author/submissions/${submission.id}`
        : `${await siteBaseUrl()}/author`;
  const showApc = status === "COPYEDITING" || status === "PRODUCTION";

  for (const recipient of recipientsFor(submission)) {
    try {
      await deliver({
        submission,
        recipient,
        kind: `submission.${status.toLowerCase()}`,
        subject: copy.subject,
        headline: copy.headline,
        intro: copy.intro,
        actionLabel: copy.action,
        actionUrl,
        extraRows: [
          { label: "Status", value: status.replaceAll("_", " ") },
          ...(showApc ? apcRows(submission.journal) : []),
        ],
      });
    } catch (error) {
      console.error(`Could not notify ${recipient.email} about ${status}.`, error);
    }
  }
}

export type NotificationArticle = {
  id: string;
  title: string;
  doi: string | null;
  journal: NotificationJournal;
  authors: { name: string; email: string | null }[];
};

export async function notifyPublishedArticle(article: NotificationArticle) {
  const recipients = new Map<string, Recipient>();

  for (const author of article.authors) {
    const rawEmail = author.email?.trim();
    if (!rawEmail) continue;
    const email = rawEmail.toLowerCase();
    recipients.set(email, {
      email: rawEmail,
      name: author.name || email,
      userId: null,
    });
  }

  const base = await journalUrl(article.journal);
  const actionUrl = `${base}/articles/${article.id}`;

  for (const recipient of recipients.values()) {
    try {
      const subject = `Your article is published — ${article.journal.name}`;
      const text = [
        `Dear ${recipient.name},`,
        "",
        "Your article is now live on the journal site. Thank you for publishing with us.",
        "",
        `Article: ${article.title}`,
        `Journal: ${article.journal.name}`,
        article.doi ? `DOI: ${article.doi}` : "",
        "",
        `Read the published article: ${actionUrl}`,
        "",
        article.journal.publisher.name,
      ]
        .filter(Boolean)
        .join("\n");

      const html = emailLayout({
        journalName: article.journal.name,
        publisherName: article.journal.publisher.name,
        body: `
        <p style="margin:0 0 14px;">Dear ${escapeHtml(recipient.name)},</p>
        <h1 style="font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;margin:0 0 14px;font-weight:normal;">
          Your article has been published.
        </h1>
        <p style="margin:0;">Your article is now live on the journal site. Thank you for publishing with us.</p>
        ${detailRows([
          { label: "Article", value: article.title },
          { label: "Journal", value: article.journal.name },
          ...(article.doi ? [{ label: "DOI", value: article.doi }] : []),
        ])}
        ${actionButton("Read the published article", actionUrl)}
      `,
      });

      const record = await db.notification.create({
        data: {
          userId: recipient.userId,
          journalId: article.journal.id,
          recipientEmail: recipient.email,
          kind: "article.published",
          subject,
          body: text,
        },
      });

      const result = await sendEmail({
        to: recipient.email,
        subject,
        text,
        html,
        replyTo:
          article.journal.contactEmail ??
          article.journal.submissionEmail ??
          undefined,
      });

      await db.notification.update({
        where: { id: record.id },
        data: {
          provider: result.provider,
          status: result.sent ? "SENT" : "FAILED",
          error: result.error ?? null,
          sentAt: result.sent ? new Date() : null,
        },
      });
    } catch (error) {
      console.error(`Could not notify ${recipient.email} about the published article.`, error);
    }
  }
}

export async function notifySubmissionDecision(
  submission: NotificationSubmission,
  decision: DecisionType,
) {
  const copy = decisionCopy(decision);
  const actionUrl = `${await siteBaseUrl()}/author/submissions/${submission.id}`;

  for (const recipient of recipientsFor(submission)) {
    try {
      await deliver({
        submission,
        recipient,
        kind: `submission.decision.${decision.toLowerCase()}`,
        subject: copy.subject,
        headline: copy.headline,
        intro: copy.intro,
        actionLabel: copy.action,
        actionUrl,
        extraRows: [
          { label: "Decision", value: decision },
          ...(decision === "ACCEPT" ? apcRows(submission.journal) : []),
        ],
      });
    } catch (error) {
      console.error(`Could not notify ${recipient.email} about decision ${decision}.`, error);
    }
  }
}

export async function notifyPaymentReceived(
  submission: NotificationSubmission,
  payment: { amount: number; currency: string; provider: string },
) {
  const actionUrl = `${await siteBaseUrl()}/author/submissions/${submission.id}`;
  const subject = "Payment received - production";
  const amount = formatMoney(payment.amount, payment.currency);
  const intro = `We have received your article processing charge of ${amount} via ${payment.provider}. Your manuscript has moved into production, and the editorial office will share publication details as they are finalised.`;

  for (const recipient of recipientsFor(submission)) {
    try {
      await deliver({
        submission,
        recipient,
        kind: "payment.received",
        subject,
        headline: "Payment received. Your article is in production.",
        intro,
        actionLabel: "Open your author dashboard",
        actionUrl,
        extraRows: [
          { label: "Amount paid", value: amount },
          { label: "Payment provider", value: payment.provider },
          { label: "Status", value: "Paid" },
        ],
      });
    } catch (error) {
      console.error(`Could not notify ${recipient.email} about payment.`, error);
    }
  }
}
