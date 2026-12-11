-- AlterTable
ALTER TABLE "Article" ADD COLUMN "publicationNotificationClaimedAt" DATETIME;
ALTER TABLE "Article" ADD COLUMN "publicationNotifiedAt" DATETIME;

-- CreateIndex
CREATE INDEX "Article_status_publishedAt_publicationNotifiedAt_idx" ON "Article"("status", "publishedAt", "publicationNotifiedAt");

-- Mark existing live articles as already notified so the release scheduler does
-- not email historical publications when it first runs. Future scheduled
-- articles remain unset and will be notified when their release time arrives.
UPDATE "Article"
SET "publicationNotifiedAt" = "publishedAt"
WHERE "status" = 'PUBLISHED'
  AND "publishedAt" IS NOT NULL
  AND "publishedAt" <= CURRENT_TIMESTAMP;
