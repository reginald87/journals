"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  ArticleFileKind,
  ArticleStatus,
} from "@prisma/client";
import { db } from "./db";
import { requireJournalAccess, writeAudit } from "./admin";

function text(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function optional(formData: FormData, key: string) {
  const value = text(formData, key);
  return value || null;
}

function flag(formData: FormData, key: string) {
  return formData.get(key) === "on" || formData.get(key) === "true";
}

function integer(formData: FormData, key: string, fallback = 0) {
  const value = Number.parseInt(text(formData, key), 10);
  return Number.isFinite(value) ? value : fallback;
}

function optionalInteger(formData: FormData, key: string) {
  const value = Number.parseInt(text(formData, key), 10);
  return Number.isFinite(value) ? value : null;
}

function dateValue(formData: FormData, key: string) {
  const value = text(formData, key);
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function keywordList(formData: FormData, key: string) {
  return JSON.stringify(
    text(formData, key)
      .split(/[\n,]+/)
      .map((value) => value.trim())
      .filter(Boolean)
      .filter((value, index, all) => all.indexOf(value) === index),
  );
}

function articleStatus(formData: FormData, key: string) {
  const value = text(formData, key) as ArticleStatus;
  return Object.values(ArticleStatus).includes(value)
    ? value
    : ArticleStatus.DRAFT;
}

function articleFileKind(formData: FormData, key: string) {
  const value = text(formData, key) as ArticleFileKind;
  return Object.values(ArticleFileKind).includes(value)
    ? value
    : ArticleFileKind.OTHER;
}

function journalBack(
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

async function getArticleForJournal(journalId: string, articleId: string) {
  return db.article.findFirst({
    where: { id: articleId, journalId },
    select: { id: true, title: true, journalId: true },
  });
}

export async function createSection(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const name = text(formData, "name");
  const sectionSlug = slugify(text(formData, "sectionSlug") || name);

  if (!name || !sectionSlug) {
    journalBack(journal.slug, "/sections", {
      error: "Section name and slug are required.",
    });
  }

  let sectionId: string;
  try {
    const section = await db.section.create({
      data: {
        journalId: journal.id,
        name,
        slug: sectionSlug,
        summary: text(formData, "summary"),
      },
    });
    sectionId = section.id;
  } catch {
    journalBack(journal.slug, "/sections", {
      error: "A section with that slug already exists.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "section.created",
    entityType: "Section",
    entityId: sectionId,
    summary: `Section created: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/sections", { saved: "Section added." });
}

export async function updateSection(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const sectionId = text(formData, "sectionId");
  const { user, journal } = await requireJournalAccess(slug);

  const section = await db.section.findFirst({
    where: { id: sectionId, journalId: journal.id },
  });
  if (!section) {
    journalBack(journal.slug, "/sections", { error: "Section not found." });
  }

  const name = text(formData, "name");
  const sectionSlug = slugify(text(formData, "sectionSlug") || name);
  if (!name || !sectionSlug) {
    journalBack(journal.slug, "/sections", {
      error: "Section name and slug are required.",
    });
  }

  try {
    await db.section.update({
      where: { id: section.id },
      data: {
        name,
        slug: sectionSlug,
        summary: text(formData, "summary"),
      },
    });
  } catch {
    journalBack(journal.slug, "/sections", {
      error: "A section with that slug already exists.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "section.updated",
    entityType: "Section",
    entityId: section.id,
    summary: `Section updated: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/sections", { saved: "Section saved." });
}

export async function deleteSection(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const sectionId = text(formData, "sectionId");
  const { user, journal } = await requireJournalAccess(slug);

  const section = await db.section.findFirst({
    where: { id: sectionId, journalId: journal.id },
  });
  if (!section) {
    journalBack(journal.slug, "/sections", { error: "Section not found." });
  }

  await db.section.delete({ where: { id: section.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "section.deleted",
    entityType: "Section",
    entityId: section.id,
    summary: `Section deleted: ${section.name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/sections", { saved: "Section deleted." });
}

export async function createIssue(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const year = integer(formData, "year", new Date().getFullYear());
  const volume = optionalInteger(formData, "volume");
  const number = optionalInteger(formData, "number");
  const title = text(formData, "title");
  const isCurrent = flag(formData, "isCurrent");
  const publishedAt = dateValue(formData, "publishedAt");
  const issueSlug =
    slugify(text(formData, "issueSlug") || title) ||
    (volume || number ? `volume-${volume ?? "na"}-issue-${number ?? "na"}-${year}` : null);

  let issueId: string;
  try {
    const issue = await db.$transaction(async (tx) => {
      const created = await tx.issue.create({
        data: {
          journalId: journal.id,
          slug: issueSlug,
          year,
          volume,
          number,
          title,
          description: text(formData, "description"),
          coverUrl: optional(formData, "coverUrl"),
          publishedAt,
          isCurrent,
        },
      });

      if (isCurrent) {
        await tx.issue.updateMany({
          where: { journalId: journal.id, id: { not: created.id } },
          data: { isCurrent: false },
        });
      }

      return created;
    });
    issueId = issue.id;
  } catch {
    journalBack(journal.slug, "/issues", {
      error: "That issue slug is already in use.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "issue.created",
    entityType: "Issue",
    entityId: issueId,
    summary: `Issue created: ${title || `${year}`}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/issues/${issueId}?saved=1`);
}

export async function updateIssue(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const issueId = text(formData, "issueId");
  const { user, journal } = await requireJournalAccess(slug);

  const issue = await db.issue.findFirst({
    where: { id: issueId, journalId: journal.id },
  });
  if (!issue) {
    journalBack(journal.slug, "/issues", { error: "Issue not found." });
  }

  const year = integer(formData, "year", issue.year);
  const volume = optionalInteger(formData, "volume");
  const number = optionalInteger(formData, "number");
  const title = text(formData, "title");
  const isCurrent = flag(formData, "isCurrent");
  const issueSlug = slugify(text(formData, "issueSlug") || title) || null;

  try {
    await db.$transaction(async (tx) => {
      if (isCurrent) {
        await tx.issue.updateMany({
          where: { journalId: journal.id, id: { not: issue.id } },
          data: { isCurrent: false },
        });
      }

      await tx.issue.update({
        where: { id: issue.id },
        data: {
          slug: issueSlug,
          year,
          volume,
          number,
          title,
          description: text(formData, "description"),
          coverUrl: optional(formData, "coverUrl"),
          publishedAt: dateValue(formData, "publishedAt"),
          isCurrent,
        },
      });
    });
  } catch {
    journalBack(journal.slug, `/issues/${issue.id}`, {
      error: "That issue slug is already in use.",
    });
  }

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "issue.updated",
    entityType: "Issue",
    entityId: issue.id,
    summary: `Issue updated: ${title || `${year}`}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/issues/${issue.id}?saved=1`);
}

export async function deleteIssue(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const issueId = text(formData, "issueId");
  const { user, journal } = await requireJournalAccess(slug);

  const issue = await db.issue.findFirst({
    where: { id: issueId, journalId: journal.id },
  });
  if (!issue) {
    journalBack(journal.slug, "/issues", { error: "Issue not found." });
  }

  await db.issue.delete({ where: { id: issue.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "issue.deleted",
    entityType: "Issue",
    entityId: issue.id,
    summary: `Issue deleted: ${issue.title || `${issue.year}`}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/issues", { saved: "Issue deleted." });
}

export async function createArticle(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const { user, journal } = await requireJournalAccess(slug);
  const title = text(formData, "title");
  if (!title) {
    journalBack(journal.slug, "/articles", {
      error: "Article title is required.",
    });
  }

  const status = articleStatus(formData, "status");
  const publishedAt =
    dateValue(formData, "publishedAt") ??
    (status === ArticleStatus.PUBLISHED ? new Date() : null);

  const article = await db.article.create({
    data: {
      journalId: journal.id,
      issueId: optional(formData, "issueId"),
      sectionId: optional(formData, "sectionId"),
      title,
      abstract: text(formData, "abstract"),
      keywords: keywordList(formData, "keywords"),
      doi: optional(formData, "doi"),
      startPage: optional(formData, "startPage"),
      endPage: optional(formData, "endPage"),
      language: text(formData, "language") || "en",
      license: optional(formData, "license"),
      pdfUrl: optional(formData, "pdfUrl"),
      status,
      isFeatured: flag(formData, "isFeatured"),
      publishedAt,
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.created",
    entityType: "Article",
    entityId: article.id,
    summary: `Article created: ${title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/articles/${article.id}?saved=1`);
}

export async function updateArticle(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const title = text(formData, "title");
  if (!title) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "Article title is required.",
    });
  }

  const status = articleStatus(formData, "status");
  const publishedAt =
    dateValue(formData, "publishedAt") ??
    (status === ArticleStatus.PUBLISHED ? new Date() : null);

  await db.article.update({
    where: { id: article.id },
    data: {
      issueId: optional(formData, "issueId"),
      sectionId: optional(formData, "sectionId"),
      title,
      abstract: text(formData, "abstract"),
      keywords: keywordList(formData, "keywords"),
      doi: optional(formData, "doi"),
      startPage: optional(formData, "startPage"),
      endPage: optional(formData, "endPage"),
      language: text(formData, "language") || "en",
      license: optional(formData, "license"),
      pdfUrl: optional(formData, "pdfUrl"),
      status,
      isFeatured: flag(formData, "isFeatured"),
      publishedAt,
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.updated",
    entityType: "Article",
    entityId: article.id,
    summary: `Article updated: ${title}`,
  });

  refreshJournal(journal.slug);
  redirect(`/admin/journals/${journal.slug}/articles/${article.id}?saved=1`);
}

export async function deleteArticle(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  await db.article.delete({ where: { id: article.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.deleted",
    entityType: "Article",
    entityId: article.id,
    summary: `Article deleted: ${article.title}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, "/articles", { saved: "Article deleted." });
}

export async function createArticleAuthor(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const name = text(formData, "name");
  if (!name) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "Author name is required.",
    });
  }

  const author = await db.articleAuthor.create({
    data: {
      articleId: article.id,
      name,
      email: optional(formData, "email"),
      affiliation: text(formData, "affiliation"),
      orcid: optional(formData, "orcid"),
      isCorresponding: flag(formData, "isCorresponding"),
      sortOrder: integer(formData, "sortOrder"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.author.created",
    entityType: "ArticleAuthor",
    entityId: author.id,
    summary: `Author added to ${article.title}: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "Author added.",
  });
}

export async function updateArticleAuthor(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const authorId = text(formData, "authorId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const author = await db.articleAuthor.findFirst({
    where: { id: authorId, articleId: article.id },
  });
  if (!author) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "Author not found.",
    });
  }

  const name = text(formData, "name");
  if (!name) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "Author name is required.",
    });
  }

  await db.articleAuthor.update({
    where: { id: author.id },
    data: {
      name,
      email: optional(formData, "email"),
      affiliation: text(formData, "affiliation"),
      orcid: optional(formData, "orcid"),
      isCorresponding: flag(formData, "isCorresponding"),
      sortOrder: integer(formData, "sortOrder"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.author.updated",
    entityType: "ArticleAuthor",
    entityId: author.id,
    summary: `Author updated for ${article.title}: ${name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "Author saved.",
  });
}

export async function deleteArticleAuthor(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const authorId = text(formData, "authorId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const author = await db.articleAuthor.findFirst({
    where: { id: authorId, articleId: article.id },
  });
  if (!author) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "Author not found.",
    });
  }

  await db.articleAuthor.delete({ where: { id: author.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.author.deleted",
    entityType: "ArticleAuthor",
    entityId: author.id,
    summary: `Author removed from ${article.title}: ${author.name}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "Author removed.",
  });
}

export async function createArticleFile(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const fileName = text(formData, "fileName");
  const storageKey = text(formData, "storageKey");
  if (!fileName || !storageKey) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "File name and file URL are required.",
    });
  }

  const file = await db.articleFile.create({
    data: {
      articleId: article.id,
      kind: articleFileKind(formData, "kind"),
      fileName,
      storageKey,
      mimeType: optional(formData, "mimeType"),
      isPublic: flag(formData, "isPublic"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.file.created",
    entityType: "ArticleFile",
    entityId: file.id,
    summary: `File added to ${article.title}: ${fileName}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "File added.",
  });
}

export async function updateArticleFile(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const fileId = text(formData, "fileId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const file = await db.articleFile.findFirst({
    where: { id: fileId, articleId: article.id },
  });
  if (!file) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "File not found.",
    });
  }

  const fileName = text(formData, "fileName");
  const storageKey = text(formData, "storageKey");
  if (!fileName || !storageKey) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "File name and file URL are required.",
    });
  }

  await db.articleFile.update({
    where: { id: file.id },
    data: {
      kind: articleFileKind(formData, "kind"),
      fileName,
      storageKey,
      mimeType: optional(formData, "mimeType"),
      isPublic: flag(formData, "isPublic"),
    },
  });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.file.updated",
    entityType: "ArticleFile",
    entityId: file.id,
    summary: `File updated for ${article.title}: ${fileName}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "File saved.",
  });
}

export async function deleteArticleFile(formData: FormData) {
  const slug = text(formData, "journalSlug");
  const articleId = text(formData, "articleId");
  const fileId = text(formData, "fileId");
  const { user, journal } = await requireJournalAccess(slug);

  const article = await getArticleForJournal(journal.id, articleId);
  if (!article) {
    journalBack(journal.slug, "/articles", { error: "Article not found." });
  }

  const file = await db.articleFile.findFirst({
    where: { id: fileId, articleId: article.id },
  });
  if (!file) {
    journalBack(journal.slug, `/articles/${article.id}`, {
      error: "File not found.",
    });
  }

  await db.articleFile.delete({ where: { id: file.id } });

  await writeAudit({
    journalId: journal.id,
    actorId: user.id,
    action: "article.file.deleted",
    entityType: "ArticleFile",
    entityId: file.id,
    summary: `File removed from ${article.title}: ${file.fileName}`,
  });

  refreshJournal(journal.slug);
  journalBack(journal.slug, `/articles/${article.id}`, {
    saved: "File removed.",
  });
}
