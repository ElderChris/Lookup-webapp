-- Icona del profilo scelta in Personalizza (dieci per le persone, dieci per
-- gli enti; chiavi in src/lib/profileIcons.js). NULL: l'iniziale del nome.
-- La foto caricata, se c'e', ha la precedenza.
ALTER TABLE "users" ADD COLUMN "avatar_icon" VARCHAR(30);
