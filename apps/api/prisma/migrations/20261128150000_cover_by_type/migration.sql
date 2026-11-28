-- Copertine per tipo di libreria: il disegno dipende dal tipo (persona,
-- lettore, categoria dell'ente) e l'avatar e' sempre l'iniziale o la foto.
-- Le preferenze di decorazione e di simbolo non servono piu'.
ALTER TABLE "user_preferences" DROP COLUMN IF EXISTS "avatar_style";
ALTER TABLE "user_preferences" DROP COLUMN IF EXISTS "avatar_symbol";
ALTER TABLE "user_preferences" DROP COLUMN IF EXISTS "cover_design";
