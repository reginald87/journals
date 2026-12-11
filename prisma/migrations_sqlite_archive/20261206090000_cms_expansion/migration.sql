-- Expand the publisher directory and journal homepage CMS fields.

ALTER TABLE "Publisher" ADD COLUMN "heroInterval" INTEGER NOT NULL DEFAULT 6000;
ALTER TABLE "Publisher" ADD COLUMN "seoTitle" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Publisher" ADD COLUMN "seoDescription" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Publisher" ADD COLUMN "ogImage" TEXT;
ALTER TABLE "Publisher" ADD COLUMN "utilityTagline" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Publisher" ADD COLUMN "utilityLinks" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Publisher" ADD COLUMN "pathwayCards" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Publisher" ADD COLUMN "publishIntro" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Publisher" ADD COLUMN "publishCards" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Publisher" ADD COLUMN "aboutIntro" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Publisher" ADD COLUMN "principles" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Publisher" ADD COLUMN "footerColumns" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Publisher" ADD COLUMN "footerNote" TEXT NOT NULL DEFAULT '';

ALTER TABLE "Journal" ADD COLUMN "heroInterval" INTEGER NOT NULL DEFAULT 6000;
ALTER TABLE "Journal" ADD COLUMN "toplineNote" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Journal" ADD COLUMN "heroMetrics" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Journal" ADD COLUMN "exploreCards" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Journal" ADD COLUMN "standards" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Journal" ADD COLUMN "footerColumns" TEXT NOT NULL DEFAULT '[]';
ALTER TABLE "Journal" ADD COLUMN "footerNote" TEXT NOT NULL DEFAULT '';
