-- Segnalazioni di contenuti illegali aperte a chiunque (Reg. UE 2022/2065,
-- art. 16) e mesi di attivita' degli account, per la media mensile dei
-- destinatari attivi (art. 24).
CREATE TABLE "dsa_notices" (
    "id" TEXT NOT NULL,
    "content_url" VARCHAR(500) NOT NULL,
    "category" VARCHAR(20) NOT NULL,
    "explanation" VARCHAR(4000) NOT NULL,
    "notifier_name" VARCHAR(120),
    "notifier_email" VARCHAR(254),
    "status" VARCHAR(20) NOT NULL DEFAULT 'received',
    "decision_note" VARCHAR(2000),
    "decided_at" TIMESTAMPTZ,
    "decided_by" VARCHAR(40),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dsa_notices_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "dsa_notices_status_created_at_idx" ON "dsa_notices"("status", "created_at");

CREATE TABLE "user_active_months" (
    "user_id" TEXT NOT NULL,
    "month" DATE NOT NULL,

    CONSTRAINT "user_active_months_pkey" PRIMARY KEY ("user_id","month")
);

CREATE INDEX "user_active_months_month_idx" ON "user_active_months"("month");

ALTER TABLE "user_active_months" ADD CONSTRAINT "user_active_months_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
