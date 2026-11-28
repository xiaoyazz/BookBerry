import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { HttpError } from '../errors';
import type { Prisma } from '../generated/prisma/client';

export const booksRouter = Router();

const bookFields = {
  id: true,
  title: true,
  author: true,
  description: true,
  genres: true,
  coverUrl: true,
  publishedYear: true,
  ratingAvg: true,
  reviewCount: true,
  source: true,
} satisfies Prisma.BookSelect;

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

booksRouter.get('/genres', async (_req, res) => {
  const rows = await prisma.$queryRaw<{ name: string; count: number }[]>`
    SELECT genre AS name, COUNT(*)::int AS count
    FROM books, unnest(genres) AS genre
    GROUP BY genre
    ORDER BY genre`;
  res.json(rows);
});

booksRouter.get('/:id', async (req, res) => {
  const { id } = z.object({ id: z.coerce.number().int().positive() }).parse(req.params);
  const book = await prisma.book.findUnique({ where: { id }, select: bookFields });
  if (!book) throw new HttpError(404, 'Book not found');
  res.json(book);
});
