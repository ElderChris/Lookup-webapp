-- Moderazione comunitaria, secondo passo: ricorso contro un avvertimento,
-- blocco dell'account al terzo avvertimento in corso con eliminazione dopo
-- 30 giorni, impronta dell'email per impedire una nuova iscrizione.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "banned_at" TIMESTAMPTZ,
ADD COLUMN "deletion_due_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "user_warnings" ADD COLUMN "appeal_text" TEXT,
ADD COLUMN "appeal_at" TIMESTAMPTZ,
ADD COLUMN "appeal_decided_at" TIMESTAMPTZ,
ADD COLUMN "appeal_outcome" VARCHAR(10),
ADD COLUMN "appeal_note" TEXT;

-- CreateTable
CREATE TABLE "banned_emails" (
    "email_hash" VARCHAR(64) NOT NULL,
    "banned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "banned_emails_pkey" PRIMARY KEY ("email_hash")
);

-- CreateIndex
CREATE INDEX "users_deletion_due_at_idx" ON "users"("deletion_due_at");
CREATE INDEX "user_warnings_appeal_at_idx" ON "user_warnings"("appeal_at");
CREATE INDEX "banned_emails_expires_at_idx" ON "banned_emails"("expires_at");
