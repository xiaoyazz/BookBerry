import { prisma } from './db';
import { Prisma } from './generated/prisma/client';

/**
 * Aggregations shared by the dashboard and the book page.
 * A scope is a SQL condition on `r` (reviews) and `b` (books) choosing which reviews count.
 */
export type Scope = Prisma.Sql;

export const allReviews: Scope = Prisma.sql`TRUE`;
export const inGenre = (genre: string): Scope => Prisma.sql`${genre} = ANY(b.genres)`;
export const forBook = (bookId: number): Scope => Prisma.sql`r.book_id = ${bookId}`;

// Sentiment always comes from the newest model, so results never mix model versions.
const LATEST_MODEL = Prisma.sql`(SELECT MAX(model_version) FROM review_sentiments)`;

export async function latestModelVersion() {
  const { _max } = await prisma.reviewSentiment.aggregate({ _max: { modelVersion: true } });
  return _max.modelVersion;
}

export async function ratingDistribution(scope: Scope) {
  const rows = await prisma.$queryRaw<{ rating: number; count: number }[]>`
    SELECT r.rating, COUNT(*)::int AS count
    FROM reviews r JOIN books b ON b.id = r.book_id
    WHERE ${scope}
    GROUP BY r.rating`;
  return [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: rows.find((row) => row.rating === rating)?.count ?? 0,
  }));
}

export async function sentimentBreakdown(scope: Scope) {
  const rows = await prisma.$queryRaw<{ label: string; count: number }[]>`
    SELECT LOWER(s.label::text) AS label, COUNT(*)::int AS count
    FROM review_sentiments s
    JOIN reviews r ON r.id = s.review_id
    JOIN books b ON b.id = r.book_id
    WHERE s.model_version = ${LATEST_MODEL} AND ${scope}
    GROUP BY s.label`;
  const count = (label: string) => rows.find((row) => row.label === label)?.count ?? 0;
  return { positive: count('positive'), neutral: count('neutral'), negative: count('negative') };
}

export function reviewsByYear(scope: Scope) {
  return prisma.$queryRaw<{ year: number; count: number; ratingAvg: number }[]>`
    SELECT EXTRACT(YEAR FROM r.reviewed_at)::int AS year,
           COUNT(*)::int AS count,
           ROUND(AVG(r.rating)::numeric, 2)::float AS "ratingAvg"
    FROM reviews r JOIN books b ON b.id = r.book_id
    WHERE ${scope}
    GROUP BY year
    ORDER BY year`;
}

export async function totals(scope: Scope) {
  const [row] = await prisma.$queryRaw<
    { books: number; reviews: number; ratingAvg: number | null }[]
  >`
    SELECT COUNT(DISTINCT b.id)::int AS books,
           COUNT(r.id)::int AS reviews,
           ROUND(AVG(r.rating)::numeric, 2)::float AS "ratingAvg"
    FROM reviews r JOIN books b ON b.id = r.book_id
    WHERE ${scope}`;
  return row;
}

/**
 * Compare genres by rating and share of positive reviews. Across all books this groups by
 * main genre; within one genre it groups by subgenre, so the chart always compares several.
 */
export function genreComparison(genre?: string) {
  const level = genre ? 2 : 1; // Postgres arrays are 1-indexed: genres[1] is the main genre.
  const scope = genre ? inGenre(genre) : allReviews;
  return prisma.$queryRaw<
    { genre: string; books: number; reviews: number; ratingAvg: number; positiveShare: number }[]
  >`
    SELECT b.genres[${level}] AS genre,
           COUNT(DISTINCT b.id)::int AS books,
           COUNT(r.id)::int AS reviews,
           ROUND(AVG(r.rating)::numeric, 2)::float AS "ratingAvg",
           ROUND(AVG(CASE WHEN s.label = 'POSITIVE' THEN 1.0 WHEN s.label IS NOT NULL THEN 0.0 END), 3)::float
             AS "positiveShare"
    FROM reviews r
    JOIN books b ON b.id = r.book_id
    LEFT JOIN review_sentiments s ON s.review_id = r.id AND s.model_version = ${LATEST_MODEL}
    WHERE ${scope} AND b.genres[${level}] IS NOT NULL
    GROUP BY genre
    ORDER BY "positiveShare" DESC NULLS LAST`;
}
