import { Router } from 'express';
import { z } from 'zod';
import {
  allReviews,
  genreComparison,
  inGenre,
  latestModelVersion,
  ratingDistribution,
  reviewsByYear,
  sentimentBreakdown,
  totals,
} from '../analytics';
import { bookFields } from '../bookFields';
import { prisma } from '../db';

export const analyticsRouter = Router();

/** Books need this many reviews to appear in "top rated", so one 5-star review cannot win. */
const TOP_RATED_MIN_REVIEWS = 50;

const query = z.object({ genre: z.string().trim().max(50).optional() });

analyticsRouter.get('/', async (req, res) => {
  const { genre } = query.parse(req.query);
  const scope = genre ? inGenre(genre) : allReviews;

  const [summary, sentiment, ratings, byYear, genres, topRated, modelVersion] = await Promise.all([
    totals(scope),
    sentimentBreakdown(scope),
    ratingDistribution(scope),
    reviewsByYear(scope),
    genreComparison(genre),
    prisma.book.findMany({
      where: {
        reviewCount: { gte: TOP_RATED_MIN_REVIEWS },
        ...(genre && { genres: { has: genre } }),
      },
      orderBy: [{ ratingAvg: 'desc' }, { reviewCount: 'desc' }],
      take: 5,
      select: bookFields,
    }),
    latestModelVersion(),
  ]);

  res.json({
    totals: summary,
    sentiment,
    ratings,
    reviewsByYear: byYear,
    genres,
    topRated,
    topRatedMinReviews: TOP_RATED_MIN_REVIEWS,
    modelVersion,
  });
});
