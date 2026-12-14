-- Aspetto della libreria (dic 2026): niente colori scelti a mano. Si
-- sceglie lo sfondo della pagina, che decide anche il colore della
-- copertina (theme resta, ricavato dallo sfondo); le disposizioni dei
-- volumi diventano griglia, scaffale e vetrina; fino a 3 volumi consigliati
-- con una breve descrizione.
ALTER TABLE "user_preferences" ADD COLUMN "background" VARCHAR(20) NOT NULL DEFAULT 'carta';

-- Chi aveva scelto un colore tiene lo stesso colore di copertina
UPDATE "user_preferences" SET "background" = CASE "theme"
    WHEN 'bordeaux' THEN 'legno'
    WHEN 'sage' THEN 'mappa'
    WHEN 'midnight' THEN 'notte'
    ELSE 'carta'
END;

-- Elenco e cronologia non ci sono piu': diventano griglia
UPDATE "user_preferences" SET "view_mode" = 'grid' WHERE "view_mode" IN ('list', 'timeline');

CREATE TABLE "library_picks" (
    "user_id" TEXT NOT NULL,
    "book_id" INTEGER NOT NULL,
    "position" SMALLINT NOT NULL,
    "note" VARCHAR(160),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_picks_pkey" PRIMARY KEY ("user_id", "book_id")
);

CREATE UNIQUE INDEX "library_picks_user_id_position_key" ON "library_picks"("user_id", "position");
CREATE INDEX "library_picks_book_id_idx" ON "library_picks"("book_id");

ALTER TABLE "library_picks" ADD CONSTRAINT "library_picks_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_picks" ADD CONSTRAINT "library_picks_book_id_fkey"
    FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
