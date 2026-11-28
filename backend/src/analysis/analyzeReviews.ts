import { prisma } from '../db';
import type { Sentiment } from '../generated/prisma/client';
import { predictSentiment } from './mlClient';

/**
 * Predict and store sentiment for the given reviews.
 * Safe to run more than once: results are keyed by (review, model version), so a
 * re-delivered job skips rows that already exist instead of duplicating them.
 */
export async function analyzeReviews(reviewIds: number[]) {
  const reviews = await prisma.review.findMany({
    where: { id: { in: reviewIds } },
    select: { id: true, text: true },
  });
  if (reviews.length === 0) return { analyzed: 0, modelVersion: null };

  const { modelVersion, predictions } = await predictSentiment(reviews.map((r) => r.text));

  const { count } = await prisma.reviewSentiment.createMany({
    data: reviews.map((review, i) => ({
      reviewId: review.id,
      modelVersion,
      label: predictions[i].label.toUpperCase() as Sentiment,
      confidence: predictions[i].confidence,
    })),
    skipDuplicates: true,
  });

  return { analyzed: count, modelVersion };
}
