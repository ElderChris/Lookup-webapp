-- Storie delle librerie nella Home (dic 2026): quando ciascun utente ha
-- guardato per l'ultima volta le novita' di una libreria. L'anello della
-- storia e' colorato se dopo questo momento la libreria ha aggiunto un
-- volume o un suo volume e' tornato disponibile.
CREATE TABLE "library_story_views" (
    "user_id" TEXT NOT NULL,
    "library_id" TEXT NOT NULL,
    "seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "library_story_views_pkey" PRIMARY KEY ("user_id", "library_id")
);

ALTER TABLE "library_story_views" ADD CONSTRAINT "library_story_views_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "library_story_views" ADD CONSTRAINT "library_story_views_library_id_fkey"
    FOREIGN KEY ("library_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
