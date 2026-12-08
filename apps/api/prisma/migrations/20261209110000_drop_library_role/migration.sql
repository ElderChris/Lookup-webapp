-- La libreria si apre con la conferma dell'email, anche senza volumi
-- (dic 2026): il ruolo lettore/curatore non serve piu'
ALTER TABLE "users" DROP COLUMN "library_role";
