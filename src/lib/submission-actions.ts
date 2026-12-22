"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type {
  ArticleStatus,
  DecisionType,
  ReviewRecommendation,
  SubmissionFileKind,
  SubmissionStatus,
} from "@prisma/client";
import { canManageSubmission, requireJournalAccess, requireSubmissionAccess, requireSubmissionManagerAccess, writeAudit } from "./admin";
import { normalizeEmail, requireUser } from "./auth";
import { db } from "./db";
import { notifyAccountCreated, notifySubmissionDecision, notifySubmissionStatus } from "./notifications";
import { sendEmail } from "./email";
import { isScheduledPublication, normalizeDoi } from "./publishing";
import { putSubmissionFile } from "./storage";
import { SUBMISSION_STATUSES } from "./submission-status";
import { PRODUCTION_UPLOAD_EXTENSIONS, buildStorageKey, isAllowedUpload } from "./uploads";

const DECISIONS: DecisionType[] = [
  "ACCEPT",
  "REVISE",
  "DECLINE",
  "SEND_FOR_REVIEW",
];

const RECOMMENDATIONS: ReviewRecommendation[] = ["ACCEPT", "REVISE", "DECLINE"];

const ACCEPTED_SUBMISSION_STATUSES: SubmissionStatus[] = [
  "COPYEDITING",
  "PRODUCTION",
  "PUBLISHED",
];

const PRODUCTION_ARTICLE_STATUSES: ArticleStatus[] = [
  "COPYEDITING",
  "PRODUCTION",
];

const PRODUCTION_FILE_KINDS: SubmissionFileKind[] = [
  "COPYEDIT",
  "PRODUCTION",
  "SUPPLEMENTARY",
  "OTHER",
];

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function optional(formData: FormData, key: string) {
  const value = text(formData, key);
  return value || null;
}

function dateTimeValue(formData: FormData, key: string) {
  const value = text(formData, key);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function productionArticleStatus(formData: FormData, fallback: ArticleStatus) {
  const value = text(formData, "articleStatus") as ArticleStatus;
  return PRODUCTION_ARTICLE_STATUSES.includes(value) ? value : fallback;
}

function productionFileKind(formData: FormData) {
  const value = text(formData, "kind") as SubmissionFileKind;
  return PRODUCTION_FILE_KINDS.includes(value) ? value : "PRODUCTION";
}

function back(
  slug: string,
  section: string,
  params: Record<string, string>,
): never {
  const search = new URLSearchParams(params).toString();
  redirect(`/admin/journals/${slug}${section}${search ? `?${search}` : ""}`);
}

function refreshJournal(slug: string) {
  revalidatePath("/");
  revalidatePath(`/journals/${slug}`, "layout");
  revalidatePath(`/admin/journals/${slug}`, "layout");
}

async function loadSubmission(journalId: string, submissionId: string) {
  return db.submission.findFirst({
    where: { id: submissionId, journalId },
    include: {
      journal: { include: { publisher: true } },
      submittedBy: true,
      authors: true,
      article: true,
    },
  });
}

async function normalizedDoiForSubmission(
  journalId: string,
  value: string,
  currentArticleId: string | null,
  slug: string,
  submissionId: string,
) {
  const doi = normalizeDoi(value);
  if (!doi) return null;

  const duplicate = await db.article.findFirst({
    where: {
      journalId,
      doi,
      ...(currentArticleId ? { id: { not: currentArticleId } } : {}),
    },
    select: { id: true },
  });

  if (duplicate) {
    back(slug, `/submissions/${submissionId}`, {
      error: "That DOI is already assigned to another article in this journal.",
    });
  }

  return doi;
}

export async function updateSubmissionStatus(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const statusValue = text(formData, "status") as SubmissionStatus;
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);

  if (!SUBMISSION_STATUSES.includes(statusValue)) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Choose a valid submission status.",
    });
  }

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) {
    back(journal.slug, "/submissions", { error: "Submission not found." });
  }

  const changed = submission.status !== statusValue;

  await db.submission.update({
    where: { id: submission.id },
    data: {
      status: statusValue,
      ...(statusValue === "UNDER_REVIEW" && submission.currentRound === 0 ? { currentRound: 1 } : {}),
      submittedAt:
        statusValue === "SUBMITTED" && !submission.submittedAt
          ? new Date()
          : submission.submittedAt,
    },
  });

  if (statusValue === "UNDER_REVIEW" && submission.currentRound === 0) {
    const existing = await db.reviewRound.findFirst({ where: { submissionId: submission.id, round: 1 }, select: { id: true } });
    if (!existing) {
      await db.reviewRound.create({ data: { submissionId: submission.id, round: 1, status: "OPEN", editorId: user.id, startedAt: new Date() } });
    }
  }

  if (changed) {
    try {
      await notifySubmissionStatus(submission, statusValue, {
        articleId: submission.article?.id,
      });
    } catch (error) {
      console.error("Could not send the status email.", error);
    }
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.status_changed",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Status changed from ${submission.status} to ${statusValue}: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: changed ? "Status updated and authors notified." : "Status saved.",
  });
}

export async function recordSubmissionDecision(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const decisionValue = text(formData, "decision") as DecisionType;
  const comments = text(formData, "comments");
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);

  if (!DECISIONS.includes(decisionValue)) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Choose a valid editorial decision.",
    });
  }

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) {
    back(journal.slug, "/submissions", { error: "Submission not found." });
  }

  const nextStatus: SubmissionStatus =
    decisionValue === "ACCEPT"
      ? "COPYEDITING"
      : decisionValue === "REVISE"
        ? "REVISION_REQUESTED"
        : decisionValue === "DECLINE"
          ? "DECLINED"
          : "UNDER_REVIEW";

  const openRound = await db.reviewRound.findFirst({
    where: { submissionId: submission.id, status: "OPEN" },
    orderBy: { round: "desc" },
    select: { id: true },
  });

  const roundId = openRound?.id ?? (decisionValue === "SEND_FOR_REVIEW"
    ? (await db.reviewRound.findFirst({ where: { submissionId: submission.id, round: Math.max(submission.currentRound, 0) + 1 }, select: { id: true } }))?.id
      ?? (await db.reviewRound.create({ data: { submissionId: submission.id, round: Math.max(submission.currentRound, 0) + 1, status: "OPEN", editorId: user.id, startedAt: new Date() } })).id
    : null);

  await db.$transaction([
    db.editorialDecision.create({
      data: {
        submissionId: submission.id,
        roundId: roundId ?? null,
        editorId: user.id,
        decision: decisionValue,
        comments,
      },
    }),
    db.submission.update({
      where: { id: submission.id },
      data: { status: nextStatus, ...(decisionValue === "SEND_FOR_REVIEW" ? { currentRound: Math.max(submission.currentRound, 0) + 1 } : {}) },
    }),
    ...(openRound && decisionValue !== "SEND_FOR_REVIEW"
      ? [db.reviewRound.update({ where: { id: openRound.id }, data: { status: "COMPLETED", completedAt: new Date() } })]
      : []),
  ]);

  try {
    if (decisionValue === "SEND_FOR_REVIEW") {
      await notifySubmissionStatus(submission, "UNDER_REVIEW");
    } else {
      await notifySubmissionDecision(submission, decisionValue);
    }
  } catch (error) {
    console.error("Could not send the decision email.", error);
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.decision_recorded",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Decision ${decisionValue} recorded: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: "Decision recorded and authors notified.",
  });
}

export async function saveSubmissionProduction(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) {
    back(journal.slug, "/submissions", { error: "Submission not found." });
  }

  if (!ACCEPTED_SUBMISSION_STATUSES.includes(submission.status)) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Accept the manuscript before creating its production record.",
    });
  }

  const issueId = optional(formData, "issueId");
  const sectionId = optional(formData, "sectionId");
  const issue = issueId
    ? await db.issue.findFirst({
        where: { id: issueId, journalId: journal.id },
        select: { id: true },
      })
    : null;

  if (issueId && !issue) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Select a valid issue for this journal.",
    });
  }

  if (sectionId) {
    const section = await db.section.findFirst({
      where: { id: sectionId, journalId: journal.id },
      select: { id: true },
    });
    if (!section) {
      back(journal.slug, `/submissions/${submissionId}`, {
        error: "Select a valid section for this journal.",
      });
    }
  }

  const articleStatus =
    submission.status === "PUBLISHED"
      ? "PUBLISHED"
      : productionArticleStatus(formData, "PRODUCTION");
  const doi = await normalizedDoiForSubmission(
    journal.id,
    text(formData, "doi"),
    submission.article?.id ?? null,
    journal.slug,
    submission.id,
  );
  const metadata = {
    issueId: issue?.id ?? null,
    sectionId: sectionId ?? submission.sectionId,
    doi,
    startPage: optional(formData, "startPage"),
    endPage: optional(formData, "endPage"),
    license: optional(formData, "license"),
    status: articleStatus,
  };

  let articleId = submission.article?.id;
  if (articleId) {
    await db.article.update({ where: { id: articleId }, data: metadata });
  } else {
    const article = await db.article.create({
      data: {
        ...metadata,
        journalId: journal.id,
        submissionId: submission.id,
        title: submission.title,
        abstract: submission.abstract,
        keywords: submission.keywords,
        language: submission.language,
        publishedAt:
          articleStatus === "PUBLISHED" ? new Date() : null,
        publicationNotifiedAt:
          articleStatus === "PUBLISHED" ? new Date() : null,
        authors: {
          create: submission.authors.map((author) => ({
            name: author.name,
            email: author.email || null,
            affiliation: author.affiliation,
            orcid: author.orcid,
            isCorresponding: author.isCorresponding,
            sortOrder: author.sortOrder,
          })),
        },
      },
    });
    articleId = article.id;
  }

  const nextSubmissionStatus: SubmissionStatus =
    articleStatus === "COPYEDITING" ? "COPYEDITING" : "PRODUCTION";
  const statusChanged =
    submission.status !== "PUBLISHED" &&
    submission.status !== nextSubmissionStatus;

  if (statusChanged) {
    await db.submission.update({
      where: { id: submission.id },
      data: { status: nextSubmissionStatus },
    });
    try {
      await notifySubmissionStatus(submission, nextSubmissionStatus);
    } catch (error) {
      console.error("Could not send the production status email.", error);
    }
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.production_saved",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Production record saved: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: "Production record saved.",
  });
}

export async function uploadProductionFile(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) {
    back(journal.slug, "/submissions", { error: "Submission not found." });
  }

  if (!ACCEPTED_SUBMISSION_STATUSES.includes(submission.status)) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Production files can be uploaded after the manuscript is accepted.",
    });
  }

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "Choose a file to upload.",
    });
  }
  if (file.size > 50 * 1024 * 1024) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "The file must be 50 MB or smaller.",
    });
  }
  if (!isAllowedUpload(file.name, PRODUCTION_UPLOAD_EXTENSIONS)) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "That file type cannot be uploaded.",
    });
  }

  const kind = productionFileKind(formData);
  const storageKey = buildStorageKey(
    "submissions",
    submission.id,
    "production",
    file.name,
  );
  await putSubmissionFile(storageKey, Buffer.from(await file.arrayBuffer()), {
    contentType: file.type || null,
  });

  const record = await db.submissionFile.create({
    data: {
      submissionId: submission.id,
      kind,
      fileName: file.name,
      storageKey,
      mimeType: file.type || null,
      size: file.size,
      uploadedById: user.id,
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.production_file_uploaded",
    entityType: "SubmissionFile",
    entityId: record.id,
    summary: `Production file uploaded for ${submission.referenceCode}: ${file.name}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: "Production file uploaded.",
  });
}

export async function publishSubmission(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) {
    back(journal.slug, "/submissions", { error: "Submission not found." });
  }

  const paidForSubmission = await db.payment.findFirst({
    where: { submissionId: submission.id, status: "PAID" },
    select: { id: true },
  });

  if (journal.apcAmount && !paidForSubmission) {
    back(journal.slug, `/submissions/${submissionId}`, {
      error: "The article processing charge has not been recorded as paid.",
    });
  }

  const publishedAt =
    dateTimeValue(formData, "publishedAt") ??
    submission.article?.publishedAt ??
    new Date();
  const scheduled = isScheduledPublication(publishedAt);

  let articleId = submission.article?.id;

  if (articleId) {
    await db.article.update({
      where: { id: articleId },
      data: {
        status: "PUBLISHED",
        publishedAt,
        publicationNotifiedAt: scheduled ? null : new Date(),
        publicationNotificationClaimedAt: null,
      },
    });
  } else {
    const article = await db.article.create({
      data: {
        journalId: journal.id,
        submissionId: submission.id,
        sectionId: submission.sectionId,
        title: submission.title,
        abstract: submission.abstract,
        keywords: submission.keywords,
        language: submission.language,
        status: "PUBLISHED",
        publishedAt,
        publicationNotifiedAt: scheduled ? null : new Date(),
        authors: {
          create: submission.authors.map((author) => ({
            name: author.name,
            email: author.email || null,
            affiliation: author.affiliation,
            orcid: author.orcid,
            isCorresponding: author.isCorresponding,
            sortOrder: author.sortOrder,
          })),
        },
      },
    });
    articleId = article.id;
  }

  await db.submission.update({
    where: { id: submission.id },
    data: { status: "PUBLISHED" },
  });

  if (!scheduled) {
    try {
      await notifySubmissionStatus(submission, "PUBLISHED", { articleId });
    } catch (error) {
      console.error("Could not send the publication email.", error);
    }
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: scheduled ? "submission.publication_scheduled" : "submission.published",
    entityType: "Submission",
    entityId: submission.id,
    summary: scheduled
      ? `Publication scheduled for ${publishedAt.toISOString()}: ${submission.referenceCode}`
      : `Submission published: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: scheduled
      ? "Publication scheduled. The article will become public at the selected time and authors will be notified by the release job."
      : "Article published and authors notified with the article link.",
  });
}
export async function startReviewRound(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);
  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) back(journal.slug, "/submissions", { error: "Submission not found." });

  const round = submission.currentRound + 1;
  await db.$transaction([
    db.reviewRound.create({
      data: {
        submissionId: submission.id,
        round,
        status: "OPEN",
        editorId: user.id,
        startedAt: new Date(),
      },
    }),
    db.submission.update({
      where: { id: submission.id },
      data: { status: "UNDER_REVIEW", currentRound: round },
    }),
  ]);

  try {
    await notifySubmissionStatus(submission, "UNDER_REVIEW");
  } catch (error) {
    console.error("Could not send review-start email.", error);
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.review_round_started",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Review round ${round} started: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, { saved: `Review round ${round} started.` });
}

export async function assignReviewer(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const roundId = text(formData, "roundId");
  const email = normalizeEmail(text(formData, "reviewerEmail"));
  const name = text(formData, "reviewerName");
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);

  if (!email) {
    back(journal.slug, `/submissions/${submissionId}`, { error: "Reviewer email is required." });
  }

  const round = await db.reviewRound.findFirst({
    where: { id: roundId, submissionId, submission: { journalId: journal.id } },
    include: { submission: { include: { journal: { include: { publisher: true } }, submittedBy: true, authors: true } } },
  });
  if (!round) back(journal.slug, `/submissions/${submissionId}`, { error: "Review round not found." });

  let reviewer = await db.user.findUnique({ where: { email } });
  let reviewerCreated = false;
  if (!reviewer) {
    reviewer = await db.user.create({
      data: {
        email,
        name: name || email.split("@")[0],
        role: "REVIEWER",
        isActive: true,
      },
    });
    reviewerCreated = true;
  }

  if (reviewerCreated) {
    try {
      await notifyAccountCreated({ id: reviewer.id, name: reviewer.name, email: reviewer.email });
    } catch (error) {
      console.error("Could not send the reviewer account creation email.", error);
    }
  }

  await db.reviewerAssignment.upsert({
    where: { roundId_reviewerId: { roundId: round.id, reviewerId: reviewer.id } },
    update: { status: "INVITED", invitedById: user.id, invitedAt: new Date() },
    create: { roundId: round.id, reviewerId: reviewer.id, invitedById: user.id, status: "INVITED" },
  });

  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? process.env.APP_URL ?? "").replace(/\/$/, "");
  const subject = `Review invitation - ${round.submission.journal.name}`;
  const loginUrl = base ? `${base}/login?next=/reviewer` : "/login?next=/reviewer";
  const resetUrl = base ? `${base}/forgot-password` : "/forgot-password";
  const bodyText = `Dear ${reviewer.name},\n\nYou have been invited to review "${round.submission.title}" (${round.submission.referenceCode}) for ${round.submission.journal.name}.\n\nSign in to view the manuscript and submit your review: ${loginUrl}\nIf you do not have a password yet, set one here: ${resetUrl}\n\nThank you.`;
  let emailError: string | null = null;
  try {
    const result = await sendEmail({ to: reviewer.email, subject, text: bodyText, replyTo: round.submission.journal.contactEmail ?? round.submission.journal.submissionEmail ?? undefined });
    await db.notification.create({ data: { userId: reviewer.id, journalId: journal.id, submissionId, recipientEmail: reviewer.email, kind: "review.invited", subject, body: bodyText, provider: result.provider, status: result.sent ? "SENT" : "FAILED", error: result.error ?? null, sentAt: result.sent ? new Date() : null } });
    if (!result.sent) emailError = result.error ?? "Email could not be delivered.";
  } catch (error) {
    emailError = error instanceof Error ? error.message : "Email could not be delivered.";
    console.error("Could not send review invitation.", error);
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.reviewer_assigned",
    entityType: "Submission",
    entityId: submissionId,
    summary: `Reviewer invited (${email}) for ${round.submission.referenceCode} round ${round.round}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submissionId}`, emailError ? { error: `Reviewer assigned, but invitation email was not delivered: ${emailError}` } : { saved: "Reviewer invited and notification email sent." });
}

export async function recordReview(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const assignmentId = text(formData, "assignmentId");
  const recommendation = text(formData, "recommendation") as ReviewRecommendation;
  const commentsToAuthor = text(formData, "commentsToAuthor");
  const commentsToEditor = text(formData, "commentsToEditor");
  const { user, journal } = await requireSubmissionAccess(slug, submissionId);

  if (!RECOMMENDATIONS.includes(recommendation)) {
    back(journal.slug, `/submissions/${submissionId}`, { error: "Choose a valid review recommendation." });
  }

  const assignment = await db.reviewerAssignment.findFirst({
    where: { id: assignmentId, round: { submissionId, submission: { journalId: journal.id } } },
    include: { review: true, round: { include: { submission: true } } },
  });
  if (!assignment) back(journal.slug, `/submissions/${submissionId}`, { error: "Reviewer assignment not found." });

  await db.$transaction([
    db.review.upsert({
      where: { assignmentId: assignment.id },
      update: { recommendation, commentsToAuthor, commentsToEditor, submittedAt: new Date() },
      create: { assignmentId: assignment.id, recommendation, commentsToAuthor, commentsToEditor, submittedAt: new Date() },
    }),
    db.reviewerAssignment.update({
      where: { id: assignment.id },
      data: { status: "COMPLETED", respondedAt: new Date() },
    }),
  ]);

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.review_recorded",
    entityType: "Submission",
    entityId: submissionId,
    summary: `Review recorded (${recommendation}) for ${assignment.round.submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submissionId}`, { saved: "Review recorded." });
}

export async function submitAssignedReview(formData: FormData) {
  const assignmentId = text(formData, "assignmentId");
  const recommendation = text(formData, "recommendation") as ReviewRecommendation;
  const commentsToAuthor = text(formData, "commentsToAuthor");
  const commentsToEditor = text(formData, "commentsToEditor");
  const user = await requireUser();

  if (!RECOMMENDATIONS.includes(recommendation)) {
    redirect(`/reviewer/assignments/${assignmentId}?error=Choose%20a%20valid%20recommendation`);
  }

  const assignment = await db.reviewerAssignment.findFirst({
    where: { id: assignmentId, reviewerId: user.id },
    include: { round: { include: { submission: { include: { journal: true } } } } },
  });
  if (!assignment) redirect("/reviewer?error=Assignment%20not%20found");
  if (assignment.status === "DECLINED") redirect(`/reviewer/assignments/${assignmentId}?error=You%20declined%20this%20invitation`);
  if (assignment.status === "INVITED") redirect(`/reviewer/assignments/${assignmentId}?error=Accept%20the%20invitation%20before%20submitting`);

  await db.$transaction([
    db.review.upsert({
      where: { assignmentId: assignment.id },
      update: { recommendation, commentsToAuthor, commentsToEditor, submittedAt: new Date() },
      create: { assignmentId: assignment.id, recommendation, commentsToAuthor, commentsToEditor, submittedAt: new Date() },
    }),
    db.reviewerAssignment.update({
      where: { id: assignment.id },
      data: { status: "COMPLETED", respondedAt: new Date() },
    }),
  ]);

  await writeAudit({
    journalId: assignment.round.submission.journalId,
    actorId: user.id,
    action: "submission.review_submitted",
    entityType: "Submission",
    entityId: assignment.round.submissionId,
    summary: `Reviewer submitted ${recommendation} for ${assignment.round.submission.referenceCode}`,
  });

  const office = assignment.round.submission.journal.contactEmail ?? assignment.round.submission.journal.submissionEmail;
  if (office) {
    const subject = `Review submitted - ${assignment.round.submission.referenceCode}`;
    const bodyText = `A review was submitted for ${assignment.round.submission.referenceCode} (${assignment.round.submission.title}).

Recommendation: ${recommendation}`;
    try {
      const result = await sendEmail({ to: office, subject, text: bodyText });
      await db.notification.create({ data: { journalId: assignment.round.submission.journalId, submissionId: assignment.round.submissionId, recipientEmail: office, kind: "review.submitted", subject, body: bodyText, provider: result.provider, status: result.sent ? "SENT" : "FAILED", error: result.error ?? null, sentAt: result.sent ? new Date() : null } });
    } catch (error) {
      console.error("Could not notify editorial office of review.", error);
    }
  }

  revalidatePath("/reviewer");
  revalidatePath(`/reviewer/assignments/${assignment.id}`);
  revalidatePath(`/admin/journals/${assignment.round.submission.journal.slug}/submissions/${assignment.round.submissionId}`);
  redirect(`/reviewer/assignments/${assignment.id}?saved=Review%20submitted`);
}
export async function assignSubmissionEditor(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const editorId = text(formData, "editorId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const submission = await loadSubmission(journal.id, submissionId);
  if (!submission) back(journal.slug, "/submissions", { error: "Submission not found." });

  let assignedEditorId: string | null = null;
  if (editorId) {
    const editor = await db.user.findFirst({
      where: {
        id: editorId,
        isActive: true,
        OR: [
          { role: { in: ["SUPER_ADMIN", "PUBLISHER_ADMIN"] } },
          { memberships: { some: { journalId: journal.id, isActive: true, role: { in: ["MANAGER", "EDITOR"] } } } },
        ],
      },
      select: { id: true, name: true },
    });
    if (!editor) back(journal.slug, `/submissions/${submissionId}`, { error: "Select a valid editor for this journal." });
    assignedEditorId = editor.id;
  }

  await db.submission.update({ where: { id: submission.id }, data: { assignedEditorId } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.editor_assigned",
    entityType: "Submission",
    entityId: submission.id,
    summary: assignedEditorId ? `Editor assigned: ${submission.referenceCode}` : `Editor unassigned: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, { saved: assignedEditorId ? "Editor assigned." : "Editor unassigned." });
}
export async function submitRevision(formData: FormData) {
  const submissionId = text(formData, "submissionId");
  const title = text(formData, "title");
  const abstract = text(formData, "abstract");
  const response = text(formData, "response");
  const manuscript = formData.get("manuscript");
  const manuscriptFile = manuscript instanceof File && manuscript.size > 0 ? manuscript : null;
  const user = await requireUser();

  if (title.length < 5) redirect(`/author/submissions/${submissionId}?error=Please+enter+a+manuscript+title`);
  if (abstract.length < 50) redirect(`/author/submissions/${submissionId}?error=Please+enter+an+abstract+of+at+least+50+characters`);

  const submission = await db.submission.findFirst({
    where: { id: submissionId, OR: [{ submittedById: user.id }, { authors: { some: { userId: user.id } } }] },
    include: { journal: { include: { publisher: true } }, submittedBy: true, authors: true },
  });
  if (!submission) redirect("/author?error=Submission+not+found");
  if (!["REVISION_REQUESTED", "RESUBMITTED"].includes(submission.status)) {
    redirect(`/author/submissions/${submissionId}?error=This+submission+is+not+accepting+revisions`);
  }

  let storageKey: string | null = null;
  if (manuscriptFile) {
    if (manuscriptFile.size > 25 * 1024 * 1024) redirect(`/author/submissions/${submissionId}?error=The+manuscript+file+must+be+25+MB+or+smaller`);
    const accepted = ["application/pdf", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    if (!accepted.includes(manuscriptFile.type)) redirect(`/author/submissions/${submissionId}?error=Please+upload+a+PDF+or+Word+manuscript+file`);
    storageKey = `submissions/${submission.id}/revisions/${Date.now()}-${encodeURIComponent(manuscriptFile.name)}`;
    const { putSubmissionFile } = await import("./storage");
    await putSubmissionFile(storageKey, Buffer.from(await manuscriptFile.arrayBuffer()), { contentType: manuscriptFile.type });
  }

  await db.$transaction(async (tx) => {
    await tx.submission.update({
      where: { id: submission.id },
      data: { title, abstract, status: "RESUBMITTED" },
    });
    if (response) {
      await tx.submissionComment.create({
        data: {
          submissionId: submission.id,
          authorId: user.id,
          body: `Revision response:\n${response}`,
        },
      });
    }
    if (manuscriptFile && storageKey) {
      await tx.submissionFile.create({
        data: { submissionId: submission.id, kind: "REVISION", fileName: manuscriptFile.name, storageKey, mimeType: manuscriptFile.type || null, size: manuscriptFile.size, uploadedById: user.id },
      });
    }
    await tx.cmsAuditLog.create({
      data: { journalId: submission.journalId, actorId: user.id, action: "submission.revision_submitted", entityType: "Submission", entityId: submission.id, summary: `Revision submitted: ${submission.referenceCode}` },
    });
  });

  try {
    await notifySubmissionStatus({ ...submission, status: "RESUBMITTED" }, "RESUBMITTED");
  } catch (error) {
    console.error("Could not send revision notification.", error);
  }
  const office = submission.journal.contactEmail ?? submission.journal.submissionEmail;
  if (office) {
    const subject = `Revision submitted - ${submission.referenceCode}`;
    const bodyText = `A revised manuscript was submitted for ${submission.referenceCode} (${submission.title}).`;
    try {
      const result = await sendEmail({ to: office, subject, text: bodyText });
      await db.notification.create({ data: { journalId: submission.journalId, submissionId: submission.id, recipientEmail: office, kind: "submission.revision_submitted", subject, body: bodyText, provider: result.provider, status: result.sent ? "SENT" : "FAILED", error: result.error ?? null, sentAt: result.sent ? new Date() : null } });
    } catch (error) { console.error("Could not notify editorial office of revision.", error); }
  }

  revalidatePath("/author");
  revalidatePath(`/author/submissions/${submission.id}`);
  revalidatePath(`/admin/journals/${submission.journal.slug}/submissions/${submission.id}`);
  redirect(`/author/submissions/${submission.id}?saved=Revision+submitted`);
}
export async function respondToReviewInvitation(formData: FormData) {
  const assignmentId = text(formData, "assignmentId");
  const response = text(formData, "response");
  const user = await requireUser();
  const assignment = await db.reviewerAssignment.findFirst({
    where: { id: assignmentId, reviewerId: user.id },
    include: { round: { include: { submission: { include: { journal: true } } } } },
  });
  if (!assignment) redirect("/reviewer?error=Assignment%20not%20found");
  if (!["INVITED", "ACCEPTED", "DECLINED"].includes(assignment.status)) {
    redirect(`/reviewer/assignments/${assignmentId}?error=This%20invitation%20cannot%20be%20changed`);
  }
  const status = response === "DECLINE" ? "DECLINED" : "ACCEPTED";
  await db.reviewerAssignment.update({
    where: { id: assignment.id },
    data: { status, respondedAt: new Date() },
  });
  const office = assignment.round.submission.journal.contactEmail ?? assignment.round.submission.journal.submissionEmail;
  if (office) {
    const subject = `Reviewer ${status.toLowerCase()} - ${assignment.round.submission.referenceCode}`;
    const bodyText = `A reviewer ${status.toLowerCase()} the invitation for ${assignment.round.submission.referenceCode} (${assignment.round.submission.title}).`;
    try {
      const result = await sendEmail({ to: office, subject, text: bodyText });
      await db.notification.create({ data: { journalId: assignment.round.submission.journalId, submissionId: assignment.round.submissionId, recipientEmail: office, kind: "review.invitation_response", subject, body: bodyText, provider: result.provider, status: result.sent ? "SENT" : "FAILED", error: result.error ?? null, sentAt: result.sent ? new Date() : null } });
    } catch (error) { console.error("Could not notify editorial office of review response.", error); }
  }
  await writeAudit({
    journalId: assignment.round.submission.journalId,
    actorId: user.id,
    action: "submission.review_invitation_responded",
    entityType: "Submission",
    entityId: assignment.round.submissionId,
    summary: `Reviewer ${status.toLowerCase()} invitation for ${assignment.round.submission.referenceCode}`,
  });
  revalidatePath("/reviewer");
  revalidatePath(`/reviewer/assignments/${assignment.id}`);
  revalidatePath(`/admin/journals/${assignment.round.submission.journal.slug}/submissions/${assignment.round.submissionId}`);
  redirect(`/reviewer/assignments/${assignment.id}?saved=Response%20saved`);
}


export async function postSubmissionComment(formData: FormData) {
  const submissionId = text(formData, "submissionId");
  const journalSlug = text(formData, "journalSlug");
  const body = text(formData, "body");
  const internal = formData.get("internal") === "on";
  const user = await requireUser();

  if (body.length < 2) {
    redirect(journalSlug ? `/admin/journals/${journalSlug}/submissions/${submissionId}?error=Write%20a%20message%20before%20posting` : `/author/submissions/${submissionId}?error=Write%20a%20message%20before%20posting`);
  }

  const submission = await db.submission.findFirst({
    where: { id: submissionId },
    include: {
      journal: true,
      authors: { select: { userId: true } },
    },
  });
  if (!submission) redirect("/author?error=Submission+not+found");

  const isAuthor = submission.submittedById === user.id || submission.authors.some((author) => author.userId === user.id);
  let isStaff = false;
  if (journalSlug) {
    const { journal } = await requireJournalAccess(journalSlug);
    isStaff = journal.id === submission.journalId && (await canManageSubmission(user, journal.id, submission.assignedEditorId));
  }

  if (!isAuthor && !isStaff) {
    redirect("/author?error=You+do+not+have+access+to+that+submission");
  }

  await db.submissionComment.create({
    data: {
      submissionId: submission.id,
      authorId: user.id,
      body,
      isInternal: isStaff && internal,
    },
  });

  if (isStaff) {
    await writeAudit({
      journalId: submission.journalId,
      actorId: user.id,
      action: "submission.comment_posted",
      entityType: "Submission",
      entityId: submission.id,
      summary: `${internal ? "Internal" : "Author-visible"} comment posted on ${submission.referenceCode}`,
    });
  }

  revalidatePath("/author");
  revalidatePath(`/author/submissions/${submission.id}`);
  revalidatePath(`/admin/journals/${submission.journal.slug}/submissions/${submission.id}`);
  revalidatePath(`/admin/journals/${submission.journal.slug}/submissions`);

  if (journalSlug) {
    redirect(`/admin/journals/${journalSlug}/submissions/${submission.id}?saved=Comment%20posted`);
  }
  redirect(`/author/submissions/${submission.id}?saved=Comment%20posted`);
}
