-- CreateEnum
CREATE TYPE "Sentiment" AS ENUM ('NEGATIVE', 'NEUTRAL', 'POSITIVE');

-- CreateTable
CREATE TABLE "review_sentiments" (
    "review_id" INTEGER NOT NULL,
    "model_version" TEXT NOT NULL,
    "label" "Sentiment" NOT NULL,
    "confidence" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_sentiments_pkey" PRIMARY KEY ("review_id","model_version")
);

-- AddForeignKey
ALTER TABLE "review_sentiments" ADD CONSTRAINT "review_sentiments_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;
