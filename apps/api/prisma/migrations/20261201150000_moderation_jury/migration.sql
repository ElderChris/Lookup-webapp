-- Moderazione comunitaria, terzo passo: giuria di utenti (candidature,
-- sorteggio di 5 giurati per caso, voto, affidabilita') e chiusura nell'app
-- dei prestiti in corso con un account bloccato.

-- AlterTable
ALTER TABLE "moderation_cases" ADD COLUMN "review_mode" VARCHAR(10),
ADD COLUMN "admin_reason" VARCHAR(20),
ADD COLUMN "jury_drawn_at" TIMESTAMPTZ,
ADD COLUMN "voting_due_at" TIMESTAMPTZ;

-- AlterTable
ALTER TABLE "loan_requests" ADD COLUMN "closed_at" TIMESTAMPTZ;

-- CreateTable
CREATE TABLE "jurors" (
    "user_id" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'candidate',
    "motivation" TEXT,
    "applied_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decided_at" TIMESTAMPTZ,
    "decided_by" VARCHAR(40),
    "status_note" TEXT,

    CONSTRAINT "jurors_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "case_jurors" (
    "case_id" INTEGER NOT NULL,
    "juror_id" TEXT NOT NULL,
    "vote" VARCHAR(10),
    "comment" TEXT,
    "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "voted_at" TIMESTAMPTZ,
    "expired_at" TIMESTAMPTZ,

    CONSTRAINT "case_jurors_pkey" PRIMARY KEY ("case_id","juror_id")
);

-- CreateIndex
CREATE INDEX "jurors_status_idx" ON "jurors"("status");
CREATE INDEX "case_jurors_juror_id_assigned_at_idx" ON "case_jurors"("juror_id", "assigned_at");

-- AddForeignKey
ALTER TABLE "jurors" ADD CONSTRAINT "jurors_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "case_jurors" ADD CONSTRAINT "case_jurors_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "moderation_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "case_jurors" ADD CONSTRAINT "case_jurors_juror_id_fkey" FOREIGN KEY ("juror_id") REFERENCES "jurors"("user_id") ON DELETE CASCADE ON UPDATE CASCADE;
