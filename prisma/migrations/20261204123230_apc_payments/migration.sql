-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "journalId" TEXT NOT NULL,
    "submissionId" TEXT NOT NULL,
    "userId" TEXT,
    "provider" TEXT NOT NULL,
    "providerReference" TEXT,
    "providerTransactionId" TEXT,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "checkoutUrl" TEXT,
    "payerEmail" TEXT NOT NULL,
    "payerName" TEXT NOT NULL,
    "metadata" TEXT NOT NULL DEFAULT '{}',
    "failureReason" TEXT,
    "paidAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Payment_journalId_fkey" FOREIGN KEY ("journalId") REFERENCES "Journal" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "Submission" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Payment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Journal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publisherId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "shortName" TEXT NOT NULL DEFAULT '',
    "coverTitle" TEXT NOT NULL DEFAULT '',
    "slug" TEXT NOT NULL,
    "subdomain" TEXT NOT NULL,
    "tagline" TEXT NOT NULL DEFAULT '',
    "description" TEXT NOT NULL DEFAULT '',
    "issn" TEXT,
    "eissn" TEXT,
    "discipline" TEXT NOT NULL DEFAULT '',
    "frequency" TEXT,
    "accessModel" TEXT,
    "peerReviewModel" TEXT,
    "contactEmail" TEXT,
    "submissionEmail" TEXT,
    "heroKicker" TEXT NOT NULL DEFAULT '',
    "heroTitle" TEXT NOT NULL DEFAULT '',
    "heroSubtitle" TEXT NOT NULL DEFAULT '',
    "accentColor" TEXT NOT NULL DEFAULT '#b7fa68',
    "backgroundColor" TEXT NOT NULL DEFAULT '#111410',
    "apcAmount" INTEGER,
    "apcCurrency" TEXT NOT NULL DEFAULT 'USD',
    "apcDescription" TEXT NOT NULL DEFAULT '',
    "logoUrl" TEXT,
    "coverUrl" TEXT,
    "isPublished" BOOLEAN NOT NULL DEFAULT false,
    "isFeatured" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Journal_publisherId_fkey" FOREIGN KEY ("publisherId") REFERENCES "Publisher" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Journal" ("accentColor", "accessModel", "backgroundColor", "contactEmail", "coverTitle", "coverUrl", "createdAt", "description", "discipline", "eissn", "frequency", "heroKicker", "heroSubtitle", "heroTitle", "id", "isFeatured", "isPublished", "issn", "logoUrl", "name", "peerReviewModel", "publisherId", "shortName", "slug", "sortOrder", "subdomain", "submissionEmail", "tagline", "updatedAt") SELECT "accentColor", "accessModel", "backgroundColor", "contactEmail", "coverTitle", "coverUrl", "createdAt", "description", "discipline", "eissn", "frequency", "heroKicker", "heroSubtitle", "heroTitle", "id", "isFeatured", "isPublished", "issn", "logoUrl", "name", "peerReviewModel", "publisherId", "shortName", "slug", "sortOrder", "subdomain", "submissionEmail", "tagline", "updatedAt" FROM "Journal";
DROP TABLE "Journal";
ALTER TABLE "new_Journal" RENAME TO "Journal";
CREATE UNIQUE INDEX "Journal_slug_key" ON "Journal"("slug");
CREATE UNIQUE INDEX "Journal_subdomain_key" ON "Journal"("subdomain");
CREATE INDEX "Journal_publisherId_isPublished_sortOrder_idx" ON "Journal"("publisherId", "isPublished", "sortOrder");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Payment_submissionId_status_idx" ON "Payment"("submissionId", "status");

-- CreateIndex
CREATE INDEX "Payment_provider_providerTransactionId_idx" ON "Payment"("provider", "providerTransactionId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_provider_providerReference_key" ON "Payment"("provider", "providerReference");
