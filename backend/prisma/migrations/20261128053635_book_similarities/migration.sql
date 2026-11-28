-- CreateTable
CREATE TABLE "book_similarities" (
    "book_id" INTEGER NOT NULL,
    "similar_book_id" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "shared_genres" TEXT[],
    "shared_terms" TEXT[],

    CONSTRAINT "book_similarities_pkey" PRIMARY KEY ("book_id","similar_book_id")
);

-- AddForeignKey
ALTER TABLE "book_similarities" ADD CONSTRAINT "book_similarities_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "book_similarities" ADD CONSTRAINT "book_similarities_similar_book_id_fkey" FOREIGN KEY ("similar_book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
