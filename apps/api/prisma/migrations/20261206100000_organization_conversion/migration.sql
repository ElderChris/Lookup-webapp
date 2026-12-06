-- Trasformazione di un account Persona in Ente (POST /api/me/organization).
-- organization_since: quando l'account e' diventato ente; NULL per chi si e'
-- iscritto come ente o e' ancora persona.
-- representation_declared_at: quando chi gestisce l'account ha dichiarato di
-- rappresentare l'ente (all'iscrizione come ente o alla trasformazione).
ALTER TABLE "users" ADD COLUMN "organization_since" TIMESTAMPTZ;
ALTER TABLE "organization_profiles" ADD COLUMN "representation_declared_at" TIMESTAMPTZ;
