-- Avviso via email al prossimo rientro di un volume in prestito, per chi
-- non l'ha tra i preferiti. Una riga vale un solo avviso: si cancella
-- quando il volume torna disponibile.
CREATE TABLE "book_watches" (
    "user_id" TEXT NOT NULL,
    "book_id" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "book_watches_pkey" PRIMARY KEY ("user_id","book_id")
);

CREATE INDEX "book_watches_book_id_idx" ON "book_watches"("book_id");

ALTER TABLE "book_watches" ADD CONSTRAINT "book_watches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "book_watches" ADD CONSTRAINT "book_watches_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
