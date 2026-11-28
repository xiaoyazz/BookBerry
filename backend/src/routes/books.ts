import { Router } from 'express';
import { z } from 'zod';
import {
  forBook,
  latestModelVersion,
  ratingDistribution,
  reviewsByYear,
  sentimentBreakdown,
} from '../analytics';
import { bookFields } from '../bookFields';
import { prisma } from '../db';
import { HttpError } from '../errors';
import type { Prisma } from '../generated/prisma/client';

export const booksRouter = Router();

const idParams = z.object({ id: z.coerce.number().int().positive() });

async function findBookOr404(id: number) {
  const book = await prisma.book.findUnique({ where: { id }, select: bookFields });
  if (!book) throw new HttpError(404, 'Book not found');
  return book;
}

const sortOrders = {
  rating: [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }],
  reviews: [{ reviewCount: 'desc' }, { ratingAvg: 'desc' }],
  title: [{ title: 'asc' }],
  newest: [{ publishedYear: { sort: 'desc', nulls: 'last' } }, { title: 'asc' }],
} satisfies Record<string, Prisma.BookOrderByWithRelationInput[]>;

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  genre: z.string().trim().max(50).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  sort: z.enum(['rating', 'reviews', 'title', 'newest']).default('rating'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

booksRouter.get('/', async (req, res) => {
  const { search, genre, minRating, sort, page, pageSize } = listQuery.parse(req.query);

  const where: Prisma.BookWhereInput = {
    ...(search && {
      OR: [
        { title: { contains: search, mode: 'insensitive' } },
        { author: { contains: search, mode: 'insensitive' } },
      ],
    }),
    ...(genre && { genres: { has: genre } }),
    ...(minRating !== undefined && { ratingAvg: { gte: minRating } }),
  };

  const [items, total] = await Promise.all([
    prisma.book.findMany({
      where,
      select: bookFields,
      orderBy: [...sortOrders[sort], { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.book.count({ where }),
  ]);

  res.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
});

const genresQuery = z.object({
  // Main genres only (the first genre of each book), e.g. for the dashboard filter.
  main: z.enum(['true', 'false']).default('false'),
});

booksRouter.get('/genres', async (req, res) => {
  const { main } = genresQuery.parse(req.query);
  const rows =
    main === 'true'
      ? await prisma.$queryRaw<{ name: string; count: number }[]>`
          SELECT genres[1] AS name, COUNT(*)::int AS count
          FROM books WHERE genres[1] IS NOT NULL
          GROUP BY name ORDER BY name`
      : await prisma.$queryRaw<{ name: string; count: number }[]>`
          SELECT genre AS name, COUNT(*)::int AS count
          FROM books, unnest(genres) AS genre
          GROUP BY genre ORDER BY genre`;
  res.json(rows);
});

booksRouter.get('/:id', async (req, res) => {
  const { id } = idParams.parse(req.params);
  res.json(await findBookOr404(id));
});

booksRouter.get('/:id/analytics', async (req, res) => {
  const { id } = idParams.parse(req.params);
  await findBookOr404(id);

  const [ratings, sentiment, byYear, similar] = await Promise.all([
    ratingDistribution(forBook(id)),
    sentimentBreakdown(forBook(id)),
    reviewsByYear(forBook(id)),
    prisma.bookSimilarity.findMany({
      where: { bookId: id },
      orderBy: { score: 'desc' },
      select: {
        score: true,
        sharedGenres: true,
        sharedTerms: true,
        similarBook: { select: bookFields },
      },
    }),
  ]);

  res.json({
    ratings,
    sentiment,
    reviewsByYear: byYear,
    similar: similar.map(({ similarBook, ...match }) => ({ book: similarBook, ...match })),
  });
});

const reviewsQuery = z.object({
  sentiment: z.enum(['positive', 'neutral', 'negative']).optional(),
  sort: z.enum(['helpful', 'recent']).default('helpful'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
});

const reviewOrders = {
  helpful: [{ helpfulVotes: 'desc' }, { reviewedAt: 'desc' }],
  recent: [{ reviewedAt: 'desc' }],
} satisfies Record<string, Prisma.ReviewOrderByWithRelationInput[]>;

booksRouter.get('/:id/reviews', async (req, res) => {
  const { id } = idParams.parse(req.params);
  const { sentiment, sort, page, pageSize } = reviewsQuery.parse(req.query);
  await findBookOr404(id);

  const modelVersion = await latestModelVersion();
  const where: Prisma.ReviewWhereInput = {
    bookId: id,
    ...(sentiment &&
      modelVersion && {
        sentiments: {
          some: {
            modelVersion,
            label: sentiment.toUpperCase() as 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE',
          },
        },
      }),
  };

  const [rows, total] = await Promise.all([
    prisma.review.findMany({
      where,
      orderBy: [...reviewOrders[sort], { id: 'asc' }],
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        rating: true,
        title: true,
        text: true,
        reviewedAt: true,
        helpfulVotes: true,
        verifiedPurchase: true,
        sentiments: {
          where: { modelVersion: modelVersion ?? undefined },
          select: { label: true, confidence: true },
        },
      },
    }),
    prisma.review.count({ where }),
  ]);

  const items = rows.map(({ sentiments, ...review }) => ({
    ...review,
    sentiment: sentiments[0]
      ? { label: sentiments[0].label.toLowerCase(), confidence: sentiments[0].confidence }
      : null,
  }));

  res.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize), modelVersion });
});
