-- Campi del volume senza modulo ne' vista: tolti.
-- publisher: mai chiesto in «Pubblica», mostrato solo nel catalogo stampabile.
-- tags: mai chiesti ne' mostrati.
-- loan_policy: senza interfaccia (sempre 'loan'): ogni volume pubblicato e'
-- prestabile, se il proprietario accetta prestiti.
ALTER TABLE "books"
  DROP COLUMN "publisher",
  DROP COLUMN "tags",
  DROP COLUMN "loan_policy";
