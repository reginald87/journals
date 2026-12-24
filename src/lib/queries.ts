import { cache } from "react";
import { db } from "./db";

export const getPublisher = cache(async () => {
  return db.publisher.findFirst({
    orderBy: { createdAt: "asc" },
  });
});

export const getPublishedJournals = cache(async () => {
  const now = new Date();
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
      apcAmount: true,
      apcCurrency: true,
      callForPapersTitle: true,
      callForPapersSummary: true,
      callForPapersDeadline: true,
      callForPapersUrl: true,
      callForPapersActive: true,
      isFeatured: true,
      sortOrder: true,
      _count: {
        select: {
          issues: true,
          articles: {
            where: {
              status: "PUBLISHED",
              OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
            },
          },
        },
      },
      articles: {
        where: {
          status: "PUBLISHED",
          OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
        },
        select: { keywords: true },
      },
    },
  });
});

export const getLatestArticles = cache(async (limit = 6) => {
  const now = new Date();
  return db.article.findMany({
    where: {
      status: "PUBLISHED",
      journal: { isPublished: true },
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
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
  const now = new Date();
  return db.issue.findFirst({
    where: { journalId, publishedAt: { not: null, lte: now } },
    orderBy: [{ isCurrent: "desc" }, { year: "desc" }, { volume: "desc" }, { number: "desc" }],
    include: {
      articles: {
        where: {
          status: "PUBLISHED",
          OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
        },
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
  const now = new Date();
  return db.issue.findFirst({
    where: { id: issueId, journalId, publishedAt: { not: null, lte: now } },
    include: {
      articles: {
        where: {
          status: "PUBLISHED",
          OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
        },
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
  const now = new Date();
  return db.issue.findMany({
    where: { journalId, publishedAt: { not: null, lte: now } },
    orderBy: [{ year: "desc" }, { volume: "desc" }, { number: "desc" }],
    include: {
      _count: {
        select: {
          articles: {
            where: {
              status: "PUBLISHED",
              OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
            },
          },
        },
      },
    },
  });
});

export const getArticle = cache(async (journalId: string, articleId: string) => {
  const now = new Date();
  return db.article.findFirst({
    where: {
      id: articleId,
      journalId,
      status: "PUBLISHED",
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
    },
    include: {
      journal: true,
      issue: true,
      section: true,
      authors: { orderBy: { sortOrder: "asc" } },
      files: { where: { isPublic: true }, orderBy: { createdAt: "asc" } },
    },
  });
});

export const getJournalArticles = cache(async (journalId: string) => {
  const now = new Date();
  return db.article.findMany({
    where: {
      journalId,
      status: "PUBLISHED",
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    include: {
      issue: true,
      section: true,
      authors: { orderBy: { sortOrder: "asc" } },
    },
  });
});

export const getRelatedArticles = cache(async (journalId: string, articleId: string, sectionId?: string | null) => {
  const now = new Date();
  return db.article.findMany({
    where: {
      journalId,
      id: { not: articleId },
      status: "PUBLISHED",
      OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
      ...(sectionId ? { sectionId } : {}),
    },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 4,
    include: {
      issue: true,
      authors: { orderBy: { sortOrder: "asc" }, take: 3 },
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
