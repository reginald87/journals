-- Batch-level payment links (one invoice for many manuscripts)
ALTER TABLE `Payment`
  MODIFY `submissionId` VARCHAR(191) NULL,
  ADD COLUMN `batchId` VARCHAR(191) NULL;

CREATE INDEX `Payment_batchId_idx` ON `Payment`(`batchId`);

ALTER TABLE `PaymentLink`
  MODIFY `submissionId` VARCHAR(191) NULL,
  ADD COLUMN `batchId` VARCHAR(191) NULL;

CREATE INDEX `PaymentLink_batchId_status_idx` ON `PaymentLink`(`batchId`, `status`);

ALTER TABLE `Payment`
  ADD CONSTRAINT `Payment_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `SubmissionBatch`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `PaymentLink`
  ADD CONSTRAINT `PaymentLink_batchId_fkey` FOREIGN KEY (`batchId`) REFERENCES `SubmissionBatch`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
