-- Bulk/institution manuscript intake, manual payment links, audit support

CREATE TABLE `SubmissionBatch` (
  `id` VARCHAR(191) NOT NULL,
  `journalId` VARCHAR(191) NOT NULL,
  `createdById` VARCHAR(191) NULL,
  `institutionName` VARCHAR(191) NOT NULL,
  `contactName` VARCHAR(191) NOT NULL DEFAULT '',
  `contactEmail` VARCHAR(191) NOT NULL DEFAULT '',
  `notes` LONGTEXT NOT NULL DEFAULT '',
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  INDEX `SubmissionBatch_journalId_createdAt_idx`(`journalId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Submission`
  ADD COLUMN `batchId` VARCHAR(191) NULL;

CREATE INDEX `Submission_batchId_idx` ON `Submission`(`batchId`);

CREATE TABLE `PaymentLink` (
  `id` VARCHAR(191) NOT NULL,
  `journalId` VARCHAR(191) NOT NULL,
  `submissionId` VARCHAR(191) NOT NULL,
  `createdById` VARCHAR(191) NULL,
  `token` VARCHAR(191) NOT NULL,
  `amount` INTEGER NOT NULL,
  `currency` VARCHAR(191) NOT NULL,
  `description` VARCHAR(191) NOT NULL DEFAULT '',
  `payerEmail` VARCHAR(191) NOT NULL DEFAULT '',
  `payerName` VARCHAR(191) NOT NULL DEFAULT '',
  `status` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
  `expiresAt` DATETIME(3) NULL,
  `paidAt` DATETIME(3) NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  UNIQUE INDEX `PaymentLink_token_key`(`token`),
  INDEX `PaymentLink_submissionId_status_idx`(`submissionId`, `status`),
  INDEX `PaymentLink_journalId_createdAt_idx`(`journalId`, `createdAt`),
  PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `Payment`
  ADD COLUMN `paymentLinkId` VARCHAR(191) NULL;

CREATE INDEX `Payment_paymentLinkId_idx` ON `Payment`(`paymentLinkId`);

ALTER TABLE `SubmissionBatch`
  ADD CONSTRAINT `SubmissionBatch_journalId_fkey` FOREIGN KEY (`journalId`) REFERENCES `Journal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `SubmissionBatch_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Submission`
  ADD CONSTRAINT `Submission_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `SubmissionBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `PaymentLink`
  ADD CONSTRAINT `PaymentLink_journalId_fkey` FOREIGN KEY (`journalId`) REFERENCES `Journal`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `PaymentLink_submissionId_fkey` FOREIGN KEY (`submissionId`) REFERENCES `Submission`(`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `PaymentLink_createdById_fkey` FOREIGN KEY (`createdById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `Payment`
  ADD CONSTRAINT `Payment_paymentLinkId_fkey` FOREIGN KEY (`paymentLinkId`) REFERENCES `PaymentLink`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
