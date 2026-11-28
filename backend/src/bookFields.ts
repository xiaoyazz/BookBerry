import type { Prisma } from './generated/prisma/client';

/** The book fields every API response returns. */
export const bookFields = {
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
