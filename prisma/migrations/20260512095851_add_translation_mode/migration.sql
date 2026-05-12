-- Phase 2B: tone/register modes for translation receipts.
--
-- Adds a TranslationMode enum and a `mode` column on message_translations.
-- The cache key changes from (messageId, target) to (messageId, target, mode)
-- because NATURAL / POLITE / EASY_JA produce meaningfully different outputs
-- for the same source message and target language.
--
-- Existing rows are backfilled with NATURAL via the column default, which
-- preserves uniqueness under the new compound key (every prior row already
-- had a unique (messageId, target) and now sits at mode = NATURAL).

-- CreateEnum
CREATE TYPE "TranslationMode" AS ENUM ('NATURAL', 'POLITE', 'EASY_JA');

-- AlterTable
ALTER TABLE "message_translations"
  ADD COLUMN "mode" "TranslationMode" NOT NULL DEFAULT 'NATURAL';

-- DropIndex
DROP INDEX "message_translations_messageId_target_key";

-- CreateIndex
CREATE UNIQUE INDEX "message_translations_messageId_target_mode_key"
  ON "message_translations"("messageId", "target", "mode");
