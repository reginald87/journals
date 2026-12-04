"use server";

import { db } from "./db";

export type SubmissionFormState = {
  status: "idle" | "error" | "success";
  message?: string;
  referenceCode?: string;
};

function optionalString(value: FormDataEntryValue | null) {
  return typeof value === "string" ? value.trim() : "";
}

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function referenceCode(slug: string) {
  const prefix = slug.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase();
  const year = new Date().getFullYear();
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}

export async function submitManuscript(
  _previous: SubmissionFormState,
  formData: FormData,
): Promise<SubmissionFormState> {
  const journalSlug = optionalString(formData.get("journalSlug"));
  const title = optionalString(formData.get("title"));
  const abstract = optionalString(formData.get("abstract"));
  const keywords = optionalString(formData.get("keywords"));
  const language = optionalString(formData.get("language")) || "en";
  const sectionId = optionalString(formData.get("sectionId"));
  const coverLetter = optionalString(formData.get("coverLetter"));
  const competingInterests = optionalString(formData.get("competingInterests"));
  const funding = optionalString(formData.get("funding"));
  const dataAvailability = optionalString(formData.get("dataAvailability"));

  const authorName = optionalString(formData.get("authorName"));
  const authorEmail = optionalString(formData.get("authorEmail")).toLowerCase();
  const authorAffiliation = optionalString(formData.get("authorAffiliation"));
  const authorOrcid = optionalString(formData.get("authorOrcid"));

  const coAuthorName = optionalString(formData.get("coAuthorName"));
  const coAuthorEmail = optionalString(formData.get("coAuthorEmail")).toLowerCase();
  const coAuthorAffiliation = optionalString(formData.get("coAuthorAffiliation"));
  const coAuthorOrcid = optionalString(formData.get("coAuthorOrcid"));

  const consent = formData.get("consent");

  if (!journalSlug) {
    return { status: "error", message: "The journal could not be identified." };
  }
  if (title.length < 5) {
    return { status: "error", message: "Please enter a manuscript title." };
  }
  if (abstract.length < 50) {
    return {
      status: "error",
      message: "Please enter an abstract of at least 50 characters.",
    };
  }
  if (!authorName) {
    return { status: "error", message: "Please enter the corresponding author's name." };
  }
  if (!isValidEmail(authorEmail)) {
    return {
      status: "error",
      message: "Please enter a valid email address for the corresponding author.",
    };
  }
  if (!consent) {
    return {
      status: "error",
      message: "Please confirm that the submission is authorised and accurate.",
    };
  }

  const journal = await db.journal.findFirst({
    where: { slug: journalSlug, isPublished: true },
    select: { id: true, slug: true },
  });

  if (!journal) {
    return { status: "error", message: "The journal could not be found." };
  }

  let resolvedSectionId: string | null = null;
  if (sectionId) {
    const section = await db.section.findFirst({
      where: { id: sectionId, journalId: journal.id },
      select: { id: true },
    });
    resolvedSectionId = section?.id ?? null;
  }

  const reviewerNames = formData.getAll("reviewerName").map(optionalString);
  const reviewerEmails = formData.getAll("reviewerEmail").map((value) =>
    optionalString(value).toLowerCase(),
  );
  const reviewerAffiliations = formData
    .getAll("reviewerAffiliation")
    .map(optionalString);

  const reviewers = reviewerNames
    .map((name, index) => ({
      name,
      email: reviewerEmails[index] ?? "",
      affiliation: reviewerAffiliations[index] ?? "",
    }))
    .filter((reviewer) => reviewer.name || reviewer.email)
    .slice(0, 5);

  if (reviewers.some((reviewer) => !reviewer.name || !isValidEmail(reviewer.email))) {
    return {
      status: "error",
      message:
        "Each suggested reviewer needs a name and a valid email address, or remove the incomplete row.",
    };
  }

  const keywordList = keywords
    .split(",")
    .map((keyword) => keyword.trim())
    .filter(Boolean);

  const code = referenceCode(journal.slug);
  const now = new Date();

  try {
    const submission = await db.$transaction(async (transaction) => {
      const user = await transaction.user.upsert({
        where: { email: authorEmail },
        update: {
          name: authorName,
          affiliation: authorAffiliation,
        },
        create: {
          email: authorEmail,
          name: authorName,
          affiliation: authorAffiliation,
          orcid: authorOrcid || null,
          role: "AUTHOR",
        },
      });

      await transaction.journalMember.upsert({
        where: {
          journalId_userId: { journalId: journal.id, userId: user.id },
        },
        update: { isActive: true },
        create: {
          journalId: journal.id,
          userId: user.id,
          role: "AUTHOR",
        },
      });

      const authors: {
        userId: string;
        name: string;
        email: string;
        affiliation: string;
        orcid: string | null;
        isCorresponding: boolean;
        sortOrder: number;
      }[] = [
        {
          userId: user.id,
          name: authorName,
          email: authorEmail,
          affiliation: authorAffiliation,
          orcid: authorOrcid || null,
          isCorresponding: true,
          sortOrder: 0,
        },
      ];

      if (coAuthorName || coAuthorEmail) {
        if (!coAuthorName || !isValidEmail(coAuthorEmail)) {
          throw new Error(
            "Each co-author needs a name and a valid email address.",
          );
        }
        authors.push({
          userId: coAuthorEmail === authorEmail ? user.id : "",
          name: coAuthorName,
          email: coAuthorEmail,
          affiliation: coAuthorAffiliation,
          orcid: coAuthorOrcid || null,
          isCorresponding: false,
          sortOrder: 1,
        });
      }

      const created = await transaction.submission.create({
        data: {
          journalId: journal.id,
          sectionId: resolvedSectionId,
          submittedById: user.id,
          referenceCode: code,
          title,
          abstract,
          keywords: JSON.stringify(keywordList),
          language,
          coverLetter,
          competingInterests,
          funding,
          dataAvailability,
          status: "SUBMITTED",
          submittedAt: now,
          authors: {
            create: authors.map((author, index) => ({
              userId: author.userId || null,
              name: author.name,
              email: author.email,
              affiliation: author.affiliation,
              orcid: author.orcid,
              isCorresponding: author.isCorresponding,
              sortOrder: index,
            })),
          },
          suggestedReviewers: {
            create: reviewers.map((reviewer, index) => ({
              name: reviewer.name,
              email: reviewer.email,
              affiliation: reviewer.affiliation,
              sortOrder: index,
            })),
          },
        },
      });

      await transaction.cmsAuditLog.create({
        data: {
          journalId: journal.id,
          actorId: user.id,
          action: "submission.created",
          entityType: "Submission",
          entityId: created.id,
          summary: `Manuscript submitted: ${title}`,
        },
      });

      return created;
    });

    return {
      status: "success",
      referenceCode: submission.referenceCode,
      message:
        "Your manuscript has been received. The editorial team will review it and contact the corresponding author by email.",
    };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "The submission could not be saved. Please try again.",
    };
  }
}
