-- AlterTable
ALTER TABLE "Journal" ADD COLUMN "callForPapersTitle" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Journal" ADD COLUMN "callForPapersSummary" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Journal" ADD COLUMN "callForPapersDeadline" DATETIME;
ALTER TABLE "Journal" ADD COLUMN "callForPapersUrl" TEXT;
ALTER TABLE "Journal" ADD COLUMN "callForPapersActive" BOOLEAN NOT NULL DEFAULT false;
