import { cache } from "react";
import { db } from "./db";

export const getPublisher = cache(async () => {
  return db.publisher.findFirst({
    orderBy: { createdAt: "asc" },
  });
});

export const getPublishedJournals = cache(async () => {
  return db.journal.findMany({
    where: { isPublished: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      shortName: true,
      coverTitle: true,
      slug: true,
      subdomain: true,
      tagline: true,
      description: true,
      discipline: true,
      accentColor: true,
      coverUrl: true,
      isFeatured: true,
      sortOrder: true,
      _count: {
        select: {
          issues: true,
          articles: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });
});

export const getLatestArticles = cache(async (limit = 6) => {
  return db.article.findMany({
    where: {
      status: "PUBLISHED",
      journal: { isPublished: true },
    },
    orderBy: [
      { isFeatured: "desc" },
      { publishedAt: "desc" },
      { createdAt: "desc" },
    ],
    take: limit,
    include: {
      journal: {
        select: {
          id: true,
          name: true,
          shortName: true,
          slug: true,
          subdomain: true,
          accentColor: true,
        },
      },
      issue: {
        select: { id: true, title: true, volume: true, number: true, year: true },
      },
      authors: { orderBy: { sortOrder: "asc" }, take: 3 },
    },
  });
});

export const getJournalBySlug = cache(async (slug: string) => {
  const journal = await db.journal.findUnique({
    where: { slug },
    include: {
      publisher: true,
      navigationItems: {
        where: { parentId: null, isVisible: true },
        orderBy: { sortOrder: "asc" },
        include: {
          children: {
            where: { isVisible: true },
            orderBy: { sortOrder: "asc" },
          },
        },
      },
    },
  });

  if (!journal || !journal.isPublished) {
    return null;
  }

  return journal;
});

export const getJournalPage = cache(async (journalId: string, slug: string) => {
  return db.journalPage.findUnique({
    where: { journalId_slug: { journalId, slug } },
    include: {
      blocks: {
        where: { isVisible: true },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
});

export const getEditorialTeam = cache(async (journalId: string) => {
  return db.editorialMember.findMany({
    where: { journalId, isVisible: true },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
});

export const getCurrentIssue = cache(async (journalId: string) => {
  return db.issue.findFirst({
    where: { journalId, publishedAt: { not: null } },
    orderBy: [{ isCurrent: "desc" }, { year: "desc" }, { volume: "desc" }, { number: "desc" }],
    include: {
      articles: {
        where: { status: "PUBLISHED" },
        orderBy: [{ startPage: "asc" }, { title: "asc" }],
        include: {
          authors: { orderBy: { sortOrder: "asc" } },
          section: true,
        },
      },
    },
  });
});

export const getIssue = cache(async (journalId: string, issueId: string) => {
  return db.issue.findFirst({
    where: { id: issueId, journalId, publishedAt: { not: null } },
    include: {
      articles: {
        where: { status: "PUBLISHED" },
        orderBy: [{ startPage: "asc" }, { title: "asc" }],
        include: {
          authors: { orderBy: { sortOrder: "asc" } },
          section: true,
        },
      },
    },
  });
});

export const getIssueList = cache(async (journalId: string) => {
  return db.issue.findMany({
    where: { journalId, publishedAt: { not: null } },
    orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
    include: {
      _count: {
        select: {
          articles: { where: { status: "PUBLISHED" } },
        },
      },
    },
  });
});

export const getArticle = cache(async (journalId: string, articleId: string) => {
  return db.article.findFirst({
    where: { id: articleId, journalId, status: "PUBLISHED" },
    include: {
      journal: true,
      issue: true,
      section: true,
      authors: { orderBy: { sortOrder: "asc" } },
      files: { where: { isPublic: true }, orderBy: { createdAt: "asc" } },
    },
  });
});

export const getSections = cache(async (journalId: string) => {
  return db.section.findMany({
    where: { journalId },
    orderBy: { name: "asc" },
  });
});

export type JournalDetail = NonNullable<
  Awaited<ReturnType<typeof getJournalBySlug>>
>;
export type JournalCardData = Awaited<
  ReturnType<typeof getPublishedJournals>
>[number];
export type IssueWithArticles = NonNullable<
  Awaited<ReturnType<typeof getCurrentIssue>>
>;
export type ArticleWithAuthors = IssueWithArticles["articles"][number];
