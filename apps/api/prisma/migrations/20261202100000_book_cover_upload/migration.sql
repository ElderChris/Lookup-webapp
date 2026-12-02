-- Copertine caricate dal proprietario (voce 6 del piano delle migliorie).
-- Le due colonne del prototipo non sono mai state usate dall'interfaccia:
-- cover_url accettava un indirizzo esterno qualsiasi, cover_data_url
-- l'immagine intera in base64 dentro il database. Al loro posto la chiave
-- dei file generati dal server (WebP, immagine media e miniatura).
ALTER TABLE "books" DROP COLUMN "cover_url";
ALTER TABLE "books" DROP COLUMN "cover_data_url";
ALTER TABLE "books" ADD COLUMN "cover_key" VARCHAR(40);
