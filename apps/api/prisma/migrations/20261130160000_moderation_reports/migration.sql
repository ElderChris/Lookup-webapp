-- Moderazione comunitaria, primo passo: segnalazioni di librerie, casi con
-- la replica della libreria e decisione dell'amministratore, avvertimenti
-- con scadenza (12 mesi).

-- CreateTable
CREATE TABLE "moderation_cases" (
    "id" SERIAL NOT NULL,
    "target_id" TEXT NOT NULL,
    "status" VARCHAR(20) NOT NULL DEFAULT 'open',
    "defense" TEXT,
    "defense_at" TIMESTAMPTZ,
    "defense_due_at" TIMESTAMPTZ NOT NULL,
    "decided_at" TIMESTAMPTZ,
    "decided_by" VARCHAR(10),
    "decision_note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "moderation_cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_reports" (
    "id" SERIAL NOT NULL,
    "case_id" INTEGER NOT NULL,
    "reporter_id" TEXT NOT NULL,
    "reason" VARCHAR(30) NOT NULL,
    "note" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_warnings" (
    "id" SERIAL NOT NULL,
    "user_id" TEXT NOT NULL,
    "case_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "revoked_at" TIMESTAMPTZ,

    CONSTRAINT "user_warnings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "moderation_cases_target_id_status_idx" ON "moderation_cases"("target_id", "status");
CREATE INDEX "moderation_cases_status_created_at_idx" ON "moderation_cases"("status", "created_at");
CREATE UNIQUE INDEX "library_reports_case_id_reporter_id_key" ON "library_reports"("case_id", "reporter_id");
CREATE INDEX "library_reports_reporter_id_created_at_idx" ON "library_reports"("reporter_id", "created_at");
CREATE UNIQUE INDEX "user_warnings_case_id_key" ON "user_warnings"("case_id");
CREATE INDEX "user_warnings_user_id_expires_at_idx" ON "user_warnings"("user_id", "expires_at");

-- AddForeignKey
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_target_id_fkey" FOREIGN KEY ("target_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_reports" ADD CONSTRAINT "library_reports_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "moderation_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_reports" ADD CONSTRAINT "library_reports_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_warnings" ADD CONSTRAINT "user_warnings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "user_warnings" ADD CONSTRAINT "user_warnings_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "moderation_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
