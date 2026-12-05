import { db } from "./db";
import { notifyPublishedArticle, notifySubmissionStatus } from "./notifications";

const CLAIM_TIMEOUT_MS = 15 * 60 * 1000;
const DEFAULT_BATCH_SIZE = 25;
const MAX_BATCH_SIZE = 100;

export type ScheduledPublicationResult = {
  due: number;
  processed: number;
  failed: number;
  skipped: number;
  errors: { articleId: string; message: string }[];
};

export async function processScheduledPublications(options: {
  now?: Date;
  limit?: number;
} = {}): Promise<ScheduledPublicationResult> {
  const now = options.now ?? new Date();
  const limit = Math.min(
    Math.max(options.limit ?? DEFAULT_BATCH_SIZE, 1),
    MAX_BATCH_SIZE,
  );
  const staleClaim = new Date(now.getTime() - CLAIM_TIMEOUT_MS);

  const dueArticles = await db.article.findMany({
    where: {
      status: "PUBLISHED",
      publishedAt: { not: null, lte: now },
      publicationNotifiedAt: null,
      OR: [
        { publicationNotificationClaimedAt: null },
        { publicationNotificationClaimedAt: { lt: staleClaim } },
      ],
    },
    orderBy: { publishedAt: "asc" },
    take: limit,
    select: { id: true },
  });

  const result: ScheduledPublicationResult = {
    due: dueArticles.length,
    processed: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };

  for (const candidate of dueArticles) {
    const claim = await db.article.updateMany({
      where: {
        id: candidate.id,
        status: "PUBLISHED",
        publishedAt: { not: null, lte: now },
        publicationNotifiedAt: null,
        OR: [
          { publicationNotificationClaimedAt: null },
          { publicationNotificationClaimedAt: { lt: staleClaim } },
        ],
      },
      data: { publicationNotificationClaimedAt: now },
    });

    if (claim.count !== 1) {
      result.skipped += 1;
      continue;
    }

    try {
      const article = await db.article.findUnique({
        where: { id: candidate.id },
        include: {
          journal: { include: { publisher: true } },
          authors: { orderBy: { sortOrder: "asc" } },
          submission: {
            include: {
              journal: { include: { publisher: true } },
              submittedBy: true,
              authors: true,
            },
          },
        },
      });

      if (
        !article ||
        article.status !== "PUBLISHED" ||
        !article.publishedAt ||
        article.publishedAt > now
      ) {
        await releaseClaim(article?.id ?? candidate.id);
        result.skipped += 1;
        continue;
      }

      if (article.submission) {
        await notifySubmissionStatus(article.submission, "PUBLISHED", {
          articleId: article.id,
        });
      } else {
        await notifyPublishedArticle({
          id: article.id,
          title: article.title,
          doi: article.doi,
          journal: article.journal,
          authors: article.authors,
        });
      }

      await db.article.update({
        where: { id: article.id },
        data: {
          publicationNotifiedAt: new Date(),
          publicationNotificationClaimedAt: null,
        },
      });
      result.processed += 1;
    } catch (error) {
      result.failed += 1;
      result.errors.push({
        articleId: candidate.id,
        message:
          error instanceof Error ? error.message : "Scheduled release failed.",
      });
      await releaseClaim(candidate.id).catch(() => undefined);
      console.error(
        `[scheduled-publication] Could not release article ${candidate.id}.`,
        error,
      );
    }
  }

  return result;
}

async function releaseClaim(articleId: string) {
  await db.article.update({
    where: { id: articleId },
    data: { publicationNotificationClaimedAt: null },
  });
}
