"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { SubmissionStatus, UserRole } from "@prisma/client";
import { db } from "./db";
import { requireJournalAccess, requirePublisherAdmin, requireSubmissionManagerAccess, writeAudit } from "./admin";
import { hashPassword, normalizeEmail } from "./auth";
import { notifyAccountCreated, notifySubmissionStatus } from "./notifications";
import { PAYMENT_CURRENCIES } from "./payments";
import { getPublisherUrl } from "./site";
import { ARTICLE_UPLOAD_EXTENSIONS, buildStorageKey, isAllowedUpload } from "./uploads";
import { putSubmissionFile } from "./storage";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}
function optional(formData: FormData, key: string) {
  const v = text(formData, key);
  return v || null;
}
function back(slug: string, section: string, params: Record<string, string>): never {
  const search = new URLSearchParams(params).toString();
  redirect(`/admin/journals/${slug}${section}${search ? `?${search}` : ""}`);
}
function refresh(slug: string) {
  revalidatePath("/admin");
  revalidatePath(`/admin/journals/${slug}`, "layout");
}
function refCode(slug: string) {
  const prefix = slug.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase();
  const year = new Date().getFullYear();
  const suffix = crypto.randomUUID().replace(/-/g, "").slice(0, 5).toUpperCase();
  return `${prefix}-${year}-${suffix}`;
}
function isValidEmail(v: string) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }

async function resolveSubmitter(input: { email: string; name: string; affiliation?: string }) {
  const email = normalizeEmail(input.email);
  const existing = await db.user.findUnique({ where: { email } });
  if (existing) {
    const user = await db.user.update({ where: { id: existing.id }, data: { name: input.name || existing.name, affiliation: input.affiliation || existing.affiliation, isActive: true } });
    return { user, created: false };
  }
  const user = await db.user.create({
    data: {
      email,
      name: input.name || email.split("@")[0],
      affiliation: input.affiliation || "",
      role: "AUTHOR",
      isActive: true,
      passwordHash: await hashPassword(randomBytes(12).toString("hex")),
    },
  });
  try {
    await notifyAccountCreated({ id: user.id, name: user.name, email: user.email });
  } catch (error) {
    console.error("Could not send the account creation email.", error);
  }
  return { user, created: true };
}

export async function createBulkInstitutionSubmissions(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);

  const institutionName = text(formData, "institutionName");
  const contactName = text(formData, "contactName");
  const contactEmail = normalizeEmail(text(formData, "contactEmail"));
  const notes = text(formData, "notes");
  const defaultStatus = (text(formData, "status") || "SUBMITTED") as SubmissionStatus;
  const sectionId = optional(formData, "sectionId");

  if (!institutionName) back(slug, "/submissions/bulk", { error: "Institution name is required." });
  if (contactEmail && !isValidEmail(contactEmail)) back(slug, "/submissions/bulk", { error: "Enter a valid institution contact email." });

  const titles = formData.getAll("title").map((v) => String(v).trim()).filter(Boolean);
  const abstracts = formData.getAll("abstract").map((v) => String(v).trim());
  const authorNames = formData.getAll("authorName").map((v) => String(v).trim());
  const authorEmails = formData.getAll("authorEmail").map((v) => normalizeEmail(String(v)));
  const affiliations = formData.getAll("authorAffiliation").map((v) => String(v).trim());
  const manuscriptFiles = formData.getAll("manuscript").filter((v): v is File => v instanceof File && v.size > 0);

  if (titles.length === 0) back(slug, "/submissions/bulk", { error: "Add at least one manuscript title." });

  for (let i = 0; i < titles.length; i++) {
    if (titles[i].length < 5) back(slug, "/submissions/bulk", { error: `Manuscript ${i + 1}: title is too short.` });
    const em = authorEmails[i] || contactEmail;
    if (!em || !isValidEmail(em)) back(slug, "/submissions/bulk", { error: `Manuscript ${i + 1}: a valid corresponding author or contact email is required.` });
    const file = manuscriptFiles[i];
    if (file && file.size > 25 * 1024 * 1024) back(slug, "/submissions/bulk", { error: `Manuscript ${i + 1}: file must be 25 MB or smaller.` });
    if (file && !isAllowedUpload(file.name, ARTICLE_UPLOAD_EXTENSIONS)) back(slug, "/submissions/bulk", { error: `Manuscript ${i + 1}: unsupported file type.` });
  }

  const submitterEmail = contactEmail || authorEmails.find((e) => isValidEmail(e)) || "";
  const { user: submitter } = await resolveSubmitter({ email: submitterEmail, name: contactName || institutionName, affiliation: institutionName });

  const batch = await db.submissionBatch.create({
    data: { journalId: journal.id, createdById: user.id, institutionName, contactName, contactEmail, notes },
  });

  const createdIds: string[] = [];
  for (let i = 0; i < titles.length; i++) {
    const email = authorEmails[i] || contactEmail;
    const name = authorNames[i] || contactName || institutionName;
    const { user: authorUser } = email === submitter.email ? { user: submitter } : await resolveSubmitter({ email, name, affiliation: affiliations[i] || institutionName });

    const submission = await db.submission.create({
      data: {
        journalId: journal.id,
        batchId: batch.id,
        sectionId: sectionId || null,
        submittedById: authorUser.id,
        referenceCode: refCode(journal.slug),
        title: titles[i],
        abstract: abstracts[i] || "",
        status: defaultStatus,
        submittedAt: defaultStatus === "DRAFT" ? null : new Date(),
        authors: {
          create: [{
            userId: authorUser.id,
            name,
            email,
            affiliation: affiliations[i] || institutionName,
            isCorresponding: true,
            sortOrder: 0,
          }],
        },
      },
    });
    createdIds.push(submission.id);

    const file = manuscriptFiles[i];
    if (file && file.size > 0) {
      const storageKey = buildStorageKey("submissions", submission.id, "manuscripts", file.name);
      await putSubmissionFile(storageKey, Buffer.from(await file.arrayBuffer()), { contentType: file.type || null });
      await db.submissionFile.create({
        data: {
          submissionId: submission.id,
          kind: "MANUSCRIPT",
          fileName: file.name,
          storageKey,
          mimeType: file.type || null,
          size: file.size,
          uploadedById: user.id,
        },
      });
    }

    if (defaultStatus !== "DRAFT") {
      try {
        await notifySubmissionStatus({
          id: submission.id,
          referenceCode: submission.referenceCode,
          title: submission.title,
          status: defaultStatus,
          journal,
          submittedBy: { id: authorUser.id, name: authorUser.name, email: authorUser.email },
          authors: [{ userId: authorUser.id, name, email }],
        }, defaultStatus);
      } catch (error) {
        console.error("Could not send the bulk submission notification.", error);
      }
    }
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.bulk_created",
    entityType: "SubmissionBatch",
    entityId: batch.id,
    summary: `Bulk intake: ${createdIds.length} manuscript(s) for ${institutionName}`,
    metadata: { count: createdIds.length, submissionIds: createdIds },
  });

  refresh(slug);
  back(slug, "/submissions", { saved: `${createdIds.length} manuscript(s) created for ${institutionName}.` });
}

export async function createManualPaymentLink(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const amountMajor = Number(text(formData, "amount"));
  const currency = text(formData, "currency").toUpperCase() || "USD";
  const description = text(formData, "description");
  const payerName = text(formData, "payerName");
  const payerEmail = normalizeEmail(text(formData, "payerEmail"));

  if (!Number.isFinite(amountMajor) || amountMajor <= 0) back(slug, `/submissions/${submissionId}`, { error: "Enter a valid amount." });
  if (!PAYMENT_CURRENCIES.includes(currency)) back(slug, `/submissions/${submissionId}`, { error: "Choose a supported currency." });
  if (payerEmail && !isValidEmail(payerEmail)) back(slug, `/submissions/${submissionId}`, { error: "Enter a valid payer email." });

  const submission = await db.submission.findFirst({ where: { id: submissionId, journalId: journal.id }, select: { id: true, referenceCode: true } });
  if (!submission) back(slug, "/submissions", { error: "Submission not found." });

  const token = randomBytes(24).toString("base64url");
  const link = await db.paymentLink.create({
    data: {
      journalId: journal.id,
      submissionId: submission.id,
      createdById: user.id,
      token,
      amount: Math.round(amountMajor * 100),
      currency,
      description,
      payerName,
      payerEmail,
      status: "ACTIVE",
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "payment_link.created",
    entityType: "PaymentLink",
    entityId: link.id,
    summary: `Manual payment link created for ${submission.referenceCode} (${currency} ${amountMajor})`,
    metadata: { submissionId, amount: link.amount, currency },
  });

  refresh(slug);
  back(slug, `/submissions/${submissionId}`, { saved: "Payment link created. Copy and share it with the payer." });
}

export async function revokePaymentLink(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const linkId = text(formData, "linkId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const link = await db.paymentLink.findFirst({ where: { id: linkId, submissionId, journalId: journal.id } });
  if (!link) back(slug, `/submissions/${submissionId}`, { error: "Payment link not found." });
  if (link.status === "PAID") back(slug, `/submissions/${submissionId}`, { error: "A paid link cannot be revoked." });

  await db.paymentLink.update({ where: { id: link.id }, data: { status: "REVOKED" } });
  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "payment_link.revoked",
    entityType: "PaymentLink",
    entityId: link.id,
    summary: `Payment link revoked for submission ${submissionId}`,
  });

  refresh(slug);
  back(slug, `/submissions/${submissionId}`, { saved: "Payment link revoked." });
}

export async function createBatchPaymentLink(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const batchId = text(formData, "batchId");
  const { user, journal } = await requireJournalAccess(slug);

  const amountMajor = Number(text(formData, "amount"));
  const currency = text(formData, "currency").toUpperCase() || "USD";
  const description = text(formData, "description");
  const payerName = text(formData, "payerName");
  const payerEmail = normalizeEmail(text(formData, "payerEmail"));

  if (!Number.isFinite(amountMajor) || amountMajor <= 0) back(slug, "/submissions", { error: "Enter a valid amount." });
  if (!PAYMENT_CURRENCIES.includes(currency)) back(slug, "/submissions", { error: "Choose a supported currency." });
  if (payerEmail && !isValidEmail(payerEmail)) back(slug, "/submissions", { error: "Enter a valid payer email." });

  const batch = await db.submissionBatch.findFirst({ where: { id: batchId, journalId: journal.id }, include: { _count: { select: { submissions: true } } } });
  if (!batch) back(slug, "/submissions", { error: "Batch not found." });

  const token = randomBytes(24).toString("base64url");
  const link = await db.paymentLink.create({
    data: {
      journalId: journal.id,
      batchId: batch.id,
      createdById: user.id,
      token,
      amount: Math.round(amountMajor * 100),
      currency,
      description: description || `APC for ${batch.institutionName} (${batch._count.submissions} manuscript(s))`,
      payerName: payerName || batch.contactName,
      payerEmail: payerEmail || batch.contactEmail,
      status: "ACTIVE",
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "payment_link.batch_created",
    entityType: "PaymentLink",
    entityId: link.id,
    summary: `Batch payment link created for ${batch.institutionName} (${currency} ${amountMajor}, ${batch._count.submissions} manuscript(s))`,
    metadata: { batchId, amount: link.amount, currency, count: batch._count.submissions },
  });

  refresh(slug);
  back(slug, "/submissions", { saved: `Batch payment link created for ${batch.institutionName}. Copy it from the batch row.` });
}

export async function manualPublishSubmission(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const submissionId = text(formData, "submissionId");
  const { user, journal } = await requireSubmissionManagerAccess(slug, submissionId);

  const submission = await db.submission.findFirst({
    where: { id: submissionId, journalId: journal.id },
    include: { authors: { orderBy: { sortOrder: "asc" } }, article: true, submittedBy: true, journal: { include: { publisher: true } } },
  });
  if (!submission) back(slug, "/submissions", { error: "Submission not found." });

  const publishedAtRaw = text(formData, "publishedAt");
  const publishedAt = publishedAtRaw ? new Date(publishedAtRaw) : new Date();
  if (Number.isNaN(publishedAt.getTime())) back(slug, `/submissions/${submissionId}`, { error: "Enter a valid publication date." });

  let articleId = submission.article?.id ?? null;
  if (articleId) {
    await db.article.update({ where: { id: articleId }, data: { status: "PUBLISHED", publishedAt, publicationNotifiedAt: new Date(), publicationNotificationClaimedAt: null } });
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
        publicationNotifiedAt: new Date(),
        authors: { create: submission.authors.map((a) => ({ name: a.name, email: a.email || null, affiliation: a.affiliation, orcid: a.orcid, isCorresponding: a.isCorresponding, sortOrder: a.sortOrder })) },
      },
    });
    articleId = article.id;
  }

  await db.submission.update({ where: { id: submission.id }, data: { status: "PUBLISHED" } });

  try {
    await notifySubmissionStatus({ ...submission, status: "PUBLISHED" }, "PUBLISHED", { articleId: articleId ?? undefined });
  } catch (error) {
    console.error("Could not send the publication email.", error);
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "submission.manually_published",
    entityType: "Submission",
    entityId: submission.id,
    summary: `Manually published: ${submission.referenceCode}`,
    metadata: { articleId },
  });

  refresh(slug);
  revalidatePath(`/journals/${slug}`, "layout");
  back(slug, `/submissions/${submissionId}`, { saved: "Submission published and authors notified." });
}

export async function createAdminUser(formData: FormData) {
  const actor = await requirePublisherAdmin();
  const name = text(formData, "name");
  const email = normalizeEmail(text(formData, "email"));
  const role = text(formData, "role") as UserRole;
  const password = String(formData.get("password") ?? "");
  const affiliation = text(formData, "affiliation");

  const allowed: UserRole[] = ["SUPER_ADMIN", "PUBLISHER_ADMIN", "JOURNAL_MANAGER", "EDITOR", "REVIEWER", "AUTHOR"];
  if (name.length < 2) redirect("/admin/users?error=Name+is+required.");
  if (!isValidEmail(email)) redirect("/admin/users?error=Valid+email+is+required.");
  if (!allowed.includes(role)) redirect("/admin/users?error=Choose+a+valid+role.");
  if (password.length < 8) redirect("/admin/users?error=Password+must+be+at+least+8+characters.");

  const existing = await db.user.findUnique({ where: { email } });
  if (existing) redirect("/admin/users?error=That+email+address+is+already+in+use.");

  const user = await db.user.create({
    data: { name, email, role, affiliation, isActive: true, emailVerifiedAt: new Date(), passwordHash: await hashPassword(password) },
  });

  try {
    await notifyAccountCreated({ id: user.id, name: user.name, email: user.email, passwordWasSet: true });
  } catch (error) {
    console.error("Could not send the account creation email.", error);
  }

  await writeAudit({ actorId: actor.id, action: "user.created", entityType: "User", entityId: user.id, summary: `Admin user created: ${email} (${role})`, metadata: { email, role } });
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=User+created.");
}

export async function updateAdminUser(formData: FormData) {
  const actor = await requirePublisherAdmin();
  const userId = text(formData, "userId");
  const name = text(formData, "name");
  const email = normalizeEmail(text(formData, "email"));
  const role = text(formData, "role") as UserRole;
  const password = String(formData.get("password") ?? "");
  const isActive = formData.get("isActive") === "on" || formData.get("isActive") === "true";

  const allowed: UserRole[] = ["SUPER_ADMIN", "PUBLISHER_ADMIN", "JOURNAL_MANAGER", "EDITOR", "REVIEWER", "AUTHOR"];
  const target = await db.user.findUnique({ where: { id: userId } });
  if (!target) redirect("/admin/users?error=User+not+found.");
  if (name.length < 2 || !isValidEmail(email) || !allowed.includes(role)) redirect("/admin/users?error=Invalid+user+details.");
  const conflict = await db.user.findUnique({ where: { email } });
  if (conflict && conflict.id !== userId) redirect("/admin/users?error=That+email+address+is+already+in+use.");
  if (actor.id === userId && !isActive) redirect("/admin/users?error=You+cannot+deactivate+your+own+account.");
  if (actor.id === userId && !["SUPER_ADMIN", "PUBLISHER_ADMIN"].includes(role)) redirect("/admin/users?error=You+cannot+remove+your+own+admin+access.");

  await db.user.update({
    where: { id: userId },
    data: { name, email, role, isActive, ...(password ? { passwordHash: await hashPassword(password) } : {}) },
  });

  await writeAudit({ actorId: actor.id, action: "user.updated", entityType: "User", entityId: userId, summary: `User updated: ${email} (${role})${password ? " [password reset]" : ""}`, metadata: { email, role, isActive, passwordReset: Boolean(password) } });
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=User+updated.");
}

export async function deleteAdminUser(formData: FormData) {
  const actor = await requirePublisherAdmin();
  const userId = text(formData, "userId");
  const confirm = text(formData, "confirmEmail");
  if (!userId) redirect("/admin/users?error=User+not+found.");
  if (actor.id === userId) redirect("/admin/users?error=You+cannot+delete+your+own+account.");

  const target = await db.user.findUnique({
    where: { id: userId },
    include: {
      _count: { select: { submissions: true, assignedSubmissions: true, reviewAssignments: true, decisions: true, submissionComments: true, auditLogs: true, memberships: true } },
    },
  });
  if (!target) redirect("/admin/users?error=User+not+found.");
  if (confirm.toLowerCase() !== target.email.toLowerCase()) redirect("/admin/users?error=Type+the+user+email+to+confirm+deletion.");

  const { deleteStorageFile } = await import("./storage");
  const submissions = await db.submission.findMany({
    where: { submittedById: userId },
    select: { id: true, referenceCode: true, files: { select: { storageKey: true } }, article: { select: { files: { select: { storageKey: true } } } } },
  });
  for (const s of submissions) {
    for (const f of s.files) { try { await deleteStorageFile(f.storageKey); } catch {} }
    for (const f of s.article?.files ?? []) { try { await deleteStorageFile(f.storageKey); } catch {} }
  }

  await db.$transaction(async (tx) => {
    await tx.submission.deleteMany({ where: { submittedById: userId } });
    await tx.submission.updateMany({ where: { assignedEditorId: userId }, data: { assignedEditorId: null } });
    await tx.reviewRound.updateMany({ where: { editorId: userId }, data: { editorId: null } });
    await tx.reviewerAssignment.updateMany({ where: { invitedById: userId }, data: { invitedById: null } });
    await tx.payment.updateMany({ where: { userId }, data: { userId: null } });
    await tx.paymentLink.updateMany({ where: { createdById: userId }, data: { createdById: null } });
    await tx.submissionBatch.updateMany({ where: { createdById: userId }, data: { createdById: null } });
    await tx.contactMessage.updateMany({ where: { repliedById: userId }, data: { repliedById: null } });
    await tx.cmsAuditLog.create({ data: { actorId: actor.id, action: "user.deleted", entityType: "User", entityId: userId, summary: `User deleted: ${target.email} (submitted manuscripts deleted: ${submissions.length})`, metadata: JSON.stringify({ email: target.email, submissionIds: submissions.map((s)=>s.id), submissionCodes: submissions.map((s)=>s.referenceCode) }) } });
    await tx.user.delete({ where: { id: userId } });
  });

  revalidatePath("/admin/users");
  revalidatePath("/admin/submissions");
  redirect(`/admin/users?saved=User+deleted.+${submissions.length}+submitted+manuscript(s)+removed.`);
}
