-- Cataloghi delle librerie scaricati per giorno e formato (voce 7 del piano
-- delle migliorie): i "download" delle statistiche. Anonimi come le
-- visualizzazioni dei volumi: solo quanti, mai chi.
CREATE TABLE "catalog_download_days" (
    "owner_id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "format" VARCHAR(10) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "catalog_download_days_pkey" PRIMARY KEY ("owner_id","day","format")
);

ALTER TABLE "catalog_download_days" ADD CONSTRAINT "catalog_download_days_owner_id_fkey"
  FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
