-- AlterTable
ALTER TABLE `Journal`
    ADD COLUMN `reviewTimeline` LONGTEXT NOT NULL DEFAULT '',
    ADD COLUMN `indexingNote` LONGTEXT NOT NULL DEFAULT '';
