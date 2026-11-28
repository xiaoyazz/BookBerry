-- CreateEnum
CREATE TYPE "DataSource" AS ENUM ('SYNTHETIC', 'AMAZON_2023');

-- CreateTable
CREATE TABLE "books" (
    "id" SERIAL NOT NULL,
    "source_id" TEXT NOT NULL,
    "source" "DataSource" NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT,
    "description" TEXT,
    "genres" TEXT[],
    "cover_url" TEXT,
    "published_year" INTEGER,
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" SERIAL NOT NULL,
    "source_id" TEXT NOT NULL,
    "book_id" INTEGER NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT,
    "text" TEXT NOT NULL,
    "reviewed_at" TIMESTAMP(3) NOT NULL,
    "helpful_votes" INTEGER NOT NULL DEFAULT 0,
    "verified_purchase" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "books_source_id_key" ON "books"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "reviews_source_id_key" ON "reviews"("source_id");

-- CreateIndex
CREATE INDEX "reviews_book_id_idx" ON "reviews"("book_id");

-- CreateIndex
CREATE INDEX "reviews_reviewed_at_idx" ON "reviews"("reviewed_at");

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "books"("id") ON DELETE CASCADE ON UPDATE CASCADE;
