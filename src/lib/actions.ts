"use server";

import {
  createSession,
  getCurrentUser,
  hashPassword,
  verifyPassword,
} from "./auth";
import { db } from "./db";
import {
  notifyAccountCreated,
  notifySubmissionStatus,
} from "./notifications";
import { sendActivationEmail } from "./account-activation";
import { SubmissionFileKind } from "@prisma/client";

export type SubmissionFormState = {
  status: "idle" | "error" | "success" | "activation_required";
  message?: string;
  referenceCode?: string;
  email?: string;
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

  const currentUser = await getCurrentUser();
  const enteredAuthorName = optionalString(formData.get("authorName"));
  const authorName = currentUser
    ? enteredAuthorName || currentUser.name
    : enteredAuthorName;
  const authorEmail = currentUser
    ? currentUser.email.toLowerCase()
    : optionalString(formData.get("authorEmail")).toLowerCase();
  const authorAffiliation = optionalString(formData.get("authorAffiliation"));
  const authorOrcid = optionalString(formData.get("authorOrcid"));
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const coAuthorName = optionalString(formData.get("coAuthorName"));
  const coAuthorEmail = optionalString(formData.get("coAuthorEmail")).toLowerCase();
  const coAuthorAffiliation = optionalString(formData.get("coAuthorAffiliation"));
  const coAuthorOrcid = optionalString(formData.get("coAuthorOrcid"));

  const consent = formData.get("consent");
  const manuscript = formData.get("manuscript");
  const manuscriptFile = manuscript instanceof File ? manuscript : null;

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

  if (!manuscriptFile) {
    return {
      status: "error",
      message: "Please upload your manuscript file.",
    };
  }
  if (manuscriptFile.size > 20 * 1024 * 1024) {
    return {
      status: "error",
      message: "The manuscript file must be 20 MB or smaller.",
    };
  }
  const acceptedManuscriptTypes = [
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ];
  const manuscriptName = manuscriptFile.name.toLowerCase();
  const hasAcceptedExtension = [".pdf", ".doc", ".docx"].some((ext) => manuscriptName.endsWith(ext));
  if (!acceptedManuscriptTypes.includes(manuscriptFile.type) && !hasAcceptedExtension) {
    return {
      status: "error",
      message: "Please upload a PDF or Word manuscript file (.pdf, .doc, or .docx).",
    };
  }

  if (!currentUser) {
    if (!password) {
      return {
        status: "error",
        message:
          "Create an author password so you can track this submission in your dashboard.",
      };
    }
    if (password.length < 8) {
      return {
        status: "error",
        message: "Choose a password of at least 8 characters.",
      };
    }
    if (password !== confirmPassword) {
      return { status: "error", message: "The passwords do not match." };
    }
  }

  const existingAccount = currentUser
    ? null
    : await db.user.findUnique({ where: { email: authorEmail } });

  if (!currentUser && existingAccount?.passwordHash) {
    const passwordValid = await verifyPassword(
      password,
      existingAccount.passwordHash,
    );
    if (!passwordValid) {
      return {
        status: "error",
        message:
          "An account already exists for this email address. Enter its password, or sign in before submitting.",
      };
    }
    if (!existingAccount.emailVerifiedAt) {
      let activationSent = false;
      let activationError: string | null = null;
      try {
        const r = await sendActivationEmail({ id: existingAccount.id, name: existingAccount.name, email: existingAccount.email });
        activationSent = r.sent;
        activationError = r.error;
      } catch (e) { activationError = e instanceof Error ? e.message : "Could not send activation email."; console.error("Could not resend activation email.", e); }
      return {
        status: "activation_required",
        email: authorEmail,
        message: activationSent
          ? "This account exists but has not been activated yet. We sent an activation email. Activate your account, sign in, then submit your manuscript."
          : `This account exists but has not been activated yet. We could not send the activation email${activationError ? ` (${activationError})` : ""}. Please use “Resend activation email” on the sign-in page, or contact support.`,
      };
    }
  }

  if (!currentUser && (!existingAccount || !existingAccount.passwordHash)) {
    const passwordHash = await hashPassword(password);
    const account = existingAccount
      ? await db.user.update({ where: { id: existingAccount.id }, data: { name: authorName, affiliation: authorAffiliation, orcid: authorOrcid || null, passwordHash, isActive: true, emailVerifiedAt: null } })
      : await db.user.create({ data: { email: authorEmail, name: authorName, affiliation: authorAffiliation, orcid: authorOrcid || null, passwordHash, role: "AUTHOR", isActive: true, emailVerifiedAt: null } });
    let activationSent = false;
    let activationError: string | null = null;
    try {
      const r = await sendActivationEmail({ id: account.id, name: account.name, email: account.email });
      activationSent = r.sent;
      activationError = r.error;
    } catch (e) { activationError = e instanceof Error ? e.message : "Could not send activation email."; console.error("Could not send activation email.", e); }
    return {
      status: "activation_required",
      email: authorEmail,
      message: activationSent
        ? "Your author account was created and an activation email was sent. Activate your account, sign in, then return to this journal to submit your manuscript. Your manuscript was not submitted yet."
        : `Your author account was created, but we could not send the activation email${activationError ? ` (${activationError})` : ""}. Please use “Resend activation email” on the sign-in page.`,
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

  const normalizedTitle = title.toLowerCase().replace(/\s+/g, " ").trim();
  const possibleDuplicates = await db.submission.findMany({
    where: { journalId: journal.id, status: { not: "WITHDRAWN" }, authors: { some: { email: { equals: authorEmail } } } },
    select: { referenceCode: true, title: true },
    take: 50,
  });
  const duplicate = possibleDuplicates.find((s) => s.title.toLowerCase().replace(/\s+/g, " ").trim() === normalizedTitle);
  if (duplicate) {
    return {
      status: "error",
      message: `A similar manuscript has already been submitted to this journal by this corresponding author (${duplicate.referenceCode}). If you need to update it, contact the editorial office or submit a revised version through the existing submission.`,
    };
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
    const transactionResult = await db.$transaction(async (transaction) => {
      const user = currentUser
        ? await transaction.user.update({
            where: { id: currentUser.id },
            data: {
              name: authorName,
              affiliation: authorAffiliation || currentUser.affiliation,
              orcid: authorOrcid || currentUser.orcid,
            },
          })
        : await transaction.user.update({
            where: { id: (existingAccount as { id: string }).id },
            data: {
              name: authorName,
              affiliation: authorAffiliation || existingAccount?.affiliation || "",
              orcid: authorOrcid || existingAccount?.orcid || null,
              isActive: true,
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
        userId: string | null;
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
        const coAuthorUser =
          coAuthorEmail === authorEmail
            ? null
            : await transaction.user.findUnique({
                where: { email: coAuthorEmail },
                select: { id: true },
              });
        authors.push({
          userId:
            coAuthorEmail === authorEmail
              ? user.id
              : (coAuthorUser?.id ?? null),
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

      const storageKey = `submissions/${created.id}/manuscripts/${Date.now()}-${encodeURIComponent(manuscriptFile.name)}`;
      const { putSubmissionFile } = await import("./storage");
      await putSubmissionFile(storageKey, Buffer.from(await manuscriptFile.arrayBuffer()), { contentType: manuscriptFile.type });

      await transaction.submissionFile.create({
        data: {
          submissionId: created.id,
          kind: SubmissionFileKind.MANUSCRIPT,
          fileName: manuscriptFile.name,
          storageKey,
          mimeType: manuscriptFile.type || null,
          size: manuscriptFile.size,
          uploadedById: user.id,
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

      return { submission: created, userId: user.id };
    });

    const { submission, userId } = transactionResult;

    let sessionError: unknown = null;
    if (!currentUser) {
      try {
        await createSession(userId);
      } catch (error) {
        sessionError = error;
        console.error("Could not start the author session.", error);
      }
    }

    let notificationError: unknown = null;


    try {
      const fullSubmission = await db.submission.findUnique({
        where: { id: submission.id },
        include: {
          journal: { include: { publisher: true } },
          submittedBy: true,
          authors: true,
        },
      });

      if (fullSubmission) {
        await notifySubmissionStatus(fullSubmission, "SUBMITTED");
      }
    } catch (error) {
      notificationError = notificationError ?? error;
      console.error("Could not send submission notifications.", error);
    }

    const message = currentUser
      ? "Your manuscript has been received. The editorial team will review it and contact the corresponding author by email."
      : sessionError
        ? "Your manuscript has been received, but we could not sign you in automatically. Please sign in with the password you set to open your author dashboard."
        : "Your manuscript has been received and your author account is ready. Use your dashboard to follow the submission as it moves through the publishing workflow.";

    return {
      status: "success",
      referenceCode: submission.referenceCode,
      message:
        message +
        (notificationError
          ? " (Confirmation email could not be delivered right now; the submission was still recorded.)"
          : ""),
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
