import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';

const app = createApp();
const prefix = `test-analytics-${Date.now()}`;
const genre = `${prefix}-genre`;
// Sorts after real "sentiment-..." versions, so it counts as the newest model during the test.
const modelVersion = 'test-model';

let bookA: number;
let bookB: number;

async function createBook(key: string, subgenre: string, reviewCount: number) {
  const book = await prisma.book.create({
    data: {
      sourceId: `${prefix}-${key}`,
      source: 'SYNTHETIC',
      title: `Book ${key}`,
      genres: [genre, subgenre],
      reviewCount,
    },
  });
  return book.id;
}

async function addReview(
  bookId: number,
  n: number,
  rating: number,
  label: 'POSITIVE' | 'NEUTRAL' | 'NEGATIVE',
) {
  await prisma.review.create({
    data: {
      sourceId: `${prefix}-${bookId}-${n}`,
      bookId,
      rating,
      text: `Review ${n}`,
      reviewedAt: new Date(`202${n % 2}-06-01`),
      sentiments: { create: { modelVersion, label, confidence: 0.9 } },
    },
  });
}

beforeAll(async () => {
  bookA = await createBook('a', 'Sub One', 60);
  bookB = await createBook('b', 'Sub Two', 3);
  await addReview(bookA, 1, 5, 'POSITIVE');
  await addReview(bookA, 2, 4, 'POSITIVE');
  await addReview(bookA, 3, 1, 'NEGATIVE');
  await addReview(bookB, 4, 3, 'NEUTRAL');
  await prisma.bookSimilarity.create({
    data: {
      bookId: bookA,
      similarBookId: bookB,
      score: 0.42,
      sharedGenres: [genre],
      sharedTerms: ['plot twist'],
    },
  });
});

afterAll(async () => {
  await prisma.book.deleteMany({ where: { sourceId: { startsWith: prefix } } });
  await prisma.$disconnect();
});

describe('GET /api/analytics', () => {
  it('aggregates only the reviews in the selected genre', async () => {
    const res = await request(app).get('/api/analytics').query({ genre });

    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ books: 2, reviews: 4, ratingAvg: 3.25 });
    expect(res.body.sentiment).toEqual({ positive: 2, neutral: 1, negative: 1 });
    expect(res.body.ratings).toEqual([
      { rating: 5, count: 1 },
      { rating: 4, count: 1 },
      { rating: 3, count: 1 },
      { rating: 2, count: 0 },
      { rating: 1, count: 1 },
    ]);
    expect(res.body.reviewsByYear.map((y: { year: number }) => y.year)).toEqual([2020, 2021]);
  });

  it('compares subgenres within a genre, and only lists well-reviewed books as top rated', async () => {
    const res = await request(app).get('/api/analytics').query({ genre });

    expect(res.body.genres).toEqual([
      { genre: 'Sub One', books: 1, reviews: 3, ratingAvg: 3.33, positiveShare: 0.667 },
      { genre: 'Sub Two', books: 1, reviews: 1, ratingAvg: 3, positiveShare: 0 },
    ]);
    expect(res.body.topRated.map((b: { id: number }) => b.id)).toEqual([bookA]);
  });
});

describe('GET /api/books/:id/analytics', () => {
  it('returns the book breakdown and explained recommendations', async () => {
    const res = await request(app).get(`/api/books/${bookA}/analytics`);

    expect(res.status).toBe(200);
    expect(res.body.sentiment).toEqual({ positive: 2, neutral: 0, negative: 1 });
    expect(res.body.similar).toEqual([
      expect.objectContaining({
        score: 0.42,
        sharedTerms: ['plot twist'],
        book: expect.objectContaining({ id: bookB }),
      }),
    ]);
  });

  it('returns 404 for a missing book', async () => {
    expect((await request(app).get('/api/books/999999999/analytics')).status).toBe(404);
  });
});

describe('GET /api/books/:id/reviews', () => {
  it('filters by predicted sentiment and includes the prediction', async () => {
    const res = await request(app)
      .get(`/api/books/${bookA}/reviews`)
      .query({ sentiment: 'negative' });

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      rating: 1,
      sentiment: { label: 'negative', confidence: 0.9 },
    });
  });
});
