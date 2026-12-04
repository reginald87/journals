"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { DecisionType, SubmissionStatus } from "@prisma/client";
import { requireJournalAccess, writeAudit } from "./admin";
import { db } from "./db";
import { notifySubmissionDecision, notifySubmissionStatus } from "./notifications";
import { SUBMISSION_STATUSES } from "./submission-status";

const DECISIONS: DecisionType[] = [
  "ACCEPT",
  "REVISE",
  "DECLINE",
  "SEND_FOR_REVIEW",
];

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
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

export async function updateSubmissionStatus(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const statusValue = text(formData, "status") as SubmissionStatus;
  const { user, journal } = await requireJournalAccess(slug);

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
      submittedAt:
        statusValue === "SUBMITTED" && !submission.submittedAt
          ? new Date()
          : submission.submittedAt,
    },
  });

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
  const { user, journal } = await requireJournalAccess(slug);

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

  await db.$transaction([
    db.editorialDecision.create({
      data: {
        submissionId: submission.id,
        editorId: user.id,
        decision: decisionValue,
        comments,
      },
    }),
    db.submission.update({
      where: { id: submission.id },
      data: { status: nextStatus },
    }),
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

export async function publishSubmission(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireJournalAccess(slug);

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

  let articleId = submission.article?.id;

  if (articleId) {
    await db.article.update({
      where: { id: articleId },
      data: {
        status: "PUBLISHED",
        publishedAt: submission.article?.publishedAt ?? new Date(),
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
        publishedAt: new Date(),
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

  try {
    await notifySubmissionStatus(submission, "PUBLISHED", { articleId });
  } catch (error) {
    console.error("Could not send the publication email.", error);
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.published",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Submission published: ${submission.referenceCode}`,
  });

  refreshJournal(journal.slug);
  back(journal.slug, `/submissions/${submission.id}`, {
    saved: "Article published and authors notified with the article link.",
  });
}
