import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/db';

const app = createApp();
const prefix = `test-analysis-${Date.now()}`;
let reviewIds: number[];

// Replace the ML service with a fake that labels "great" texts positive and others negative.
const fetchMock = jest.spyOn(global, 'fetch');
function mockMlService() {
  fetchMock.mockImplementation(async (_url, init) => {
    const { texts } = JSON.parse(String(init?.body)) as { texts: string[] };
    const predictions = texts.map((t) => ({
      label: t.includes('great') ? 'positive' : 'negative',
      confidence: 0.9,
    }));
    return new Response(JSON.stringify({ modelVersion: 'test-model', predictions }));
  });
}

function pushMessage(data: unknown) {
  return {
    message: { data: Buffer.from(JSON.stringify(data)).toString('base64'), messageId: '1' },
    subscription: 'projects/test/subscriptions/review-analysis-push',
  };
}

beforeAll(async () => {
  const book = await prisma.book.create({
    data: { sourceId: prefix, source: 'SYNTHETIC', title: 'Analysis Test Book' },
  });
  const texts = ['A great read.', 'Dull and slow.'];
  reviewIds = [];
  for (const [i, text] of texts.entries()) {
    const review = await prisma.review.create({
      data: {
        sourceId: `${prefix}-${i}`,
        bookId: book.id,
        rating: 4,
        text,
        reviewedAt: new Date(),
      },
    });
    reviewIds.push(review.id);
  }
});

afterAll(async () => {
  await prisma.book.deleteMany({ where: { sourceId: prefix } });
  fetchMock.mockRestore();
  await prisma.$disconnect();
});

const storedSentiments = () =>
  prisma.reviewSentiment.findMany({
    where: { reviewId: { in: reviewIds } },
    orderBy: { reviewId: 'asc' },
  });

describe('POST /api/internal/analysis', () => {
  it('stores one sentiment per review, and a re-delivered job adds nothing', async () => {
    mockMlService();

    const first = await request(app)
      .post('/api/internal/analysis')
      .send(pushMessage({ reviewIds }));
    const again = await request(app)
      .post('/api/internal/analysis')
      .send(pushMessage({ reviewIds }));

    expect(first.status).toBe(204);
    expect(again.status).toBe(204);
    const sentiments = await storedSentiments();
    expect(sentiments.map((s) => s.label)).toEqual(['POSITIVE', 'NEGATIVE']);
    expect(sentiments.every((s) => s.modelVersion === 'test-model')).toBe(true);
  });

  it('rejects a malformed job so Pub/Sub retries it and then dead-letters it', async () => {
    const res = await request(app)
      .post('/api/internal/analysis')
      .send(pushMessage({ reviewIds: ['not-a-number'] }));

    expect(res.status).toBe(400);
  });

  it('fails when the ML service is down, so the job is retried', async () => {
    fetchMock.mockResolvedValue(new Response('unavailable', { status: 503 }));

    const res = await request(app).post('/api/internal/analysis').send(pushMessage({ reviewIds }));

    expect(res.status).toBe(500);
  });
});
