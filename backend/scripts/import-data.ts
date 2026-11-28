/**
 * Import processed books, reviews, and (if present) recommendations (JSONL) into Postgres.
 *
 * Usage: npm run db:import -- [directory]   (default: ../data/samples)
 *
 * Safe to re-run: books are upserted, existing reviews are skipped, and each book's
 * recommendations are replaced.
 * Ends with a reconciliation report whose counts must add up.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import { enqueuePendingAnalysis } from '../src/analysis/queue';
import { prisma } from '../src/db';
import { DataSource } from '../src/generated/prisma/client';

const sources = { synthetic: DataSource.SYNTHETIC, amazon_2023: DataSource.AMAZON_2023 };

const bookSchema = z.object({
  sourceId: z.string().min(1),
  source: z.enum(['synthetic', 'amazon_2023']),
  title: z.string().trim().min(1),
  author: z.string().nullish(),
  description: z.string().nullish(),
  genres: z.array(z.string()).default([]),
  coverUrl: z.url().nullish(),
  publishedYear: z.number().int().nullish(),
});

const reviewSchema = z.object({
  sourceId: z.string().min(1),
  bookSourceId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  title: z.string().nullish(),
  text: z.string().trim().min(1),
  reviewedAt: z.coerce.date(),
  helpfulVotes: z.number().int().min(0).default(0),
  verifiedPurchase: z.boolean().default(false),
});

const similaritySchema = z.object({
  bookSourceId: z.string().min(1),
  similarSourceId: z.string().min(1),
  score: z.number(),
  sharedGenres: z.array(z.string()).default([]),
  sharedTerms: z.array(z.string()).default([]),
});

type Rejection = { line: number; reason: string };

export function parseJsonl<T>(content: string, schema: z.ZodType<T>) {
  const rows: T[] = [];
  const rejected: Rejection[] = [];

  content.split('\n').forEach((text, index) => {
    if (!text.trim()) return;
    const line = index + 1;
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      rejected.push({ line, reason: 'invalid JSON' });
      return;
    }
    const result = schema.safeParse(json);
    if (result.success) rows.push(result.data);
    else rejected.push({ line, reason: z.prettifyError(result.error).replaceAll('\n', ' ') });
  });

  return { rows, rejected };
}

async function importBooks(books: z.infer<typeof bookSchema>[]) {
  for (const { source, ...book } of books) {
    const data = { ...book, source: sources[source] };
    await prisma.book.upsert({ where: { sourceId: book.sourceId }, create: data, update: data });
  }
}

async function importReviews(reviews: z.infer<typeof reviewSchema>[]) {
  const books = await prisma.book.findMany({ select: { id: true, sourceId: true } });
  const bookIds = new Map(books.map((b) => [b.sourceId, b.id]));

  const rows = [];
  let unknownBook = 0;
  for (const { bookSourceId, ...review } of reviews) {
    const bookId = bookIds.get(bookSourceId);
    if (bookId === undefined) unknownBook++;
    else rows.push({ ...review, bookId });
  }

  let inserted = 0;
  for (let i = 0; i < rows.length; i += 1000) {
    const batch = rows.slice(i, i + 1000);
    inserted += (await prisma.review.createMany({ data: batch, skipDuplicates: true })).count;
  }

  return { inserted, alreadyPresent: rows.length - inserted, unknownBook };
}

async function importSimilarities(similarities: z.infer<typeof similaritySchema>[]) {
  const books = await prisma.book.findMany({ select: { id: true, sourceId: true } });
  const bookIds = new Map(books.map((b) => [b.sourceId, b.id]));

  const rows = [];
  for (const { bookSourceId, similarSourceId, ...rest } of similarities) {
    const bookId = bookIds.get(bookSourceId);
    const similarBookId = bookIds.get(similarSourceId);
    if (bookId !== undefined && similarBookId !== undefined) {
      rows.push({ bookId, similarBookId, ...rest });
    }
  }

  const affected = [...new Set(rows.map((r) => r.bookId))];
  await prisma.$transaction([
    prisma.bookSimilarity.deleteMany({ where: { bookId: { in: affected } } }),
    prisma.bookSimilarity.createMany({ data: rows }),
  ]);
  return { imported: rows.length, unknownBook: similarities.length - rows.length };
}

async function refreshBookStats() {
  await prisma.$executeRaw`
    UPDATE books b
    SET rating_avg = s.avg, review_count = s.count
    FROM (
      SELECT bk.id, COALESCE(AVG(r.rating), 0) AS avg, COUNT(r.id)::int AS count
      FROM books bk LEFT JOIN reviews r ON r.book_id = bk.id
      GROUP BY bk.id
    ) s
    WHERE b.id = s.id`;
}

function printRejections(label: string, rejected: Rejection[]) {
  for (const r of rejected.slice(0, 5)) console.warn(`  ${label} line ${r.line}: ${r.reason}`);
  if (rejected.length > 5) console.warn(`  ...and ${rejected.length - 5} more`);
}

async function main() {
  const dir = path.resolve(process.argv[2] ?? '../data/samples');
  const books = parseJsonl(readFileSync(path.join(dir, 'books.jsonl'), 'utf8'), bookSchema);
  const reviews = parseJsonl(readFileSync(path.join(dir, 'reviews.jsonl'), 'utf8'), reviewSchema);

  await importBooks(books.rows);
  const result = await importReviews(reviews.rows);
  await refreshBookStats();

  const reviewsRead = reviews.rows.length + reviews.rejected.length;
  const accounted =
    reviews.rejected.length + result.unknownBook + result.inserted + result.alreadyPresent;

  console.log(`\nImport from ${dir}`);
  console.table({
    books: {
      read: books.rows.length + books.rejected.length,
      rejected: books.rejected.length,
      upserted: books.rows.length,
    },
    reviews: {
      read: reviewsRead,
      rejected: reviews.rejected.length,
      unknownBook: result.unknownBook,
      inserted: result.inserted,
      alreadyPresent: result.alreadyPresent,
    },
  });
  printRejections('books', books.rejected);
  printRejections('reviews', reviews.rejected);

  if (accounted !== reviewsRead) {
    throw new Error(
      `Reconciliation failed: ${reviewsRead} reviews read, ${accounted} accounted for`,
    );
  }
  console.log('Reconciliation OK: every review read is accounted for.');

  const similarPath = path.join(dir, 'similar_books.jsonl');
  if (existsSync(similarPath)) {
    const similar = parseJsonl(readFileSync(similarPath, 'utf8'), similaritySchema);
    const { imported, unknownBook } = await importSimilarities(similar.rows);
    console.log(
      `Recommendations: ${imported} imported, ${unknownBook} skipped (unknown book), ${similar.rejected.length} rejected.`,
    );
    printRejections('recommendations', similar.rejected);
  }

  const queued = await enqueuePendingAnalysis();
  console.log(
    `Queued ${queued.reviews} reviews for analysis in ${queued.messages} Pub/Sub messages.`,
  );
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
