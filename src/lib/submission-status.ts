import type { SubmissionStatus } from "@prisma/client";

export const SUBMISSION_STATUSES: SubmissionStatus[] = [
  "DRAFT",
  "SUBMITTED",
  "EDITORIAL_REVIEW",
  "UNDER_REVIEW",
  "REVISION_REQUESTED",
  "RESUBMITTED",
  "COPYEDITING",
  "PRODUCTION",
  "PUBLISHED",
  "DECLINED",
  "WITHDRAWN",
];

const labels: Record<SubmissionStatus, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Submitted",
  EDITORIAL_REVIEW: "Editorial assessment",
  UNDER_REVIEW: "Under review",
  REVISION_REQUESTED: "Revision requested",
  RESUBMITTED: "Revision received",
  COPYEDITING: "Accepted — copyediting",
  PRODUCTION: "Accepted — production",
  PUBLISHED: "Published",
  DECLINED: "Declined",
  WITHDRAWN: "Withdrawn",
};

const descriptions: Record<SubmissionStatus, string> = {
  DRAFT: "The submission has not been sent to the journal.",
  SUBMITTED: "The editorial office has received the manuscript.",
  EDITORIAL_REVIEW: "The editors are assessing the manuscript.",
  UNDER_REVIEW: "The manuscript is with peer reviewers.",
  REVISION_REQUESTED: "The editors have requested a revision.",
  RESUBMITTED: "The revised manuscript has been received.",
  COPYEDITING: "The manuscript has been accepted and is being copyedited.",
  PRODUCTION: "The accepted article is in production.",
  PUBLISHED: "The article is live on the journal site.",
  DECLINED: "The journal has not accepted the manuscript.",
  WITHDRAWN: "The submission has been withdrawn.",
};

export function submissionStatusLabel(status: string) {
  return labels[status as SubmissionStatus] ?? status.replaceAll("_", " ");
}

export function submissionStatusDescription(status: string) {
  return (
    descriptions[status as SubmissionStatus] ??
    "Open the submission for the latest editorial information."
  );
}

export function submissionStatusTone(status: string) {
  if (status === "PUBLISHED") return "published";
  if (status === "DECLINED") return "declined";
  if (status === "WITHDRAWN") return "withdrawn";
  if (status === "COPYEDITING" || status === "PRODUCTION") return "accepted";
  if (
    status === "UNDER_REVIEW" ||
    status === "EDITORIAL_REVIEW" ||
    status === "REVISION_REQUESTED" ||
    status === "RESUBMITTED"
  ) {
    return "review";
  }
  return "neutral";
}

export function formatSubmissionDate(value: Date | null | undefined) {
  if (!value) return "—";
  return value.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
