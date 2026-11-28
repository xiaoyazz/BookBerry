import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';

const app = createApp();

// A genre unique to this test run, so tests only see the books they create.
const genre = `test-genre-${Date.now()}`;
const prefix = `test-${Date.now()}`;

const testBooks = [
  {
    title: 'Alpha Test Book',
    author: 'Ada Writer',
    ratingAvg: 4.5,
    reviewCount: 10,
    publishedYear: 2001,
  },
  {
    title: 'Beta Test Book',
    author: 'Ben Author',
    ratingAvg: 3.2,
    reviewCount: 40,
    publishedYear: 2020,
  },
  {
    title: 'Gamma Test Book',
    author: 'Ada Writer',
    ratingAvg: 2.1,
    reviewCount: 5,
    publishedYear: 2010,
  },
];

let firstId: number;

beforeAll(async () => {
  for (const [i, book] of testBooks.entries()) {
    const created = await prisma.book.create({
      data: { ...book, sourceId: `${prefix}-${i}`, source: 'SYNTHETIC', genres: [genre] },
    });
    if (i === 0) firstId = created.id;
  }
});

afterAll(async () => {
  await prisma.book.deleteMany({ where: { sourceId: { startsWith: prefix } } });
  await prisma.$disconnect();
});

const titles = (res: request.Response) => res.body.items.map((b: { title: string }) => b.title);

describe('GET /api/books', () => {
  it('sorts by rating by default and returns paging info', async () => {
    const res = await request(app).get('/api/books').query({ genre });

    expect(res.status).toBe(200);
    expect(titles(res)).toEqual(['Alpha Test Book', 'Beta Test Book', 'Gamma Test Book']);
    expect(res.body).toMatchObject({ page: 1, total: 3, totalPages: 1 });
  });

  it('supports other sort orders', async () => {
    const byReviews = await request(app).get('/api/books').query({ genre, sort: 'reviews' });
    const newest = await request(app).get('/api/books').query({ genre, sort: 'newest' });

    expect(titles(byReviews)[0]).toBe('Beta Test Book');
    expect(titles(newest)).toEqual(['Beta Test Book', 'Gamma Test Book', 'Alpha Test Book']);
  });

  it('searches title and author, ignoring case', async () => {
    const res = await request(app).get('/api/books').query({ genre, search: 'ada writer' });

    expect(titles(res)).toEqual(['Alpha Test Book', 'Gamma Test Book']);
  });

  it('filters by minimum rating', async () => {
    const res = await request(app).get('/api/books').query({ genre, minRating: 3 });

    expect(res.body.total).toBe(2);
  });

  it('paginates', async () => {
    const res = await request(app).get('/api/books').query({ genre, pageSize: 2, page: 2 });

    expect(titles(res)).toEqual(['Gamma Test Book']);
    expect(res.body.totalPages).toBe(2);
  });

  it('rejects invalid query parameters', async () => {
    const res = await request(app).get('/api/books').query({ sort: 'random', pageSize: 500 });

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(['sort', 'pageSize']));
  });
});

describe('GET /api/books/genres', () => {
  it('lists genres with book counts', async () => {
    const res = await request(app).get('/api/books/genres');

    expect(res.status).toBe(200);
    expect(res.body).toContainEqual({ name: genre, count: 3 });
  });
});

describe('GET /api/books/:id', () => {
  it('returns one book', async () => {
    const res = await request(app).get(`/api/books/${firstId}`);

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: firstId, title: 'Alpha Test Book', source: 'SYNTHETIC' });
  });

  it('returns 404 for a missing book and 400 for a bad id', async () => {
    expect((await request(app).get('/api/books/999999999')).status).toBe(404);
    expect((await request(app).get('/api/books/abc')).status).toBe(400);
  });
});
