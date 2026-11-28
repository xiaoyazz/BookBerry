/**
 * Queue analysis for every review that has no sentiment result yet,
 * for example after the ML service was down during an import.
 *
 * Usage: npm run analysis:enqueue
 */
import { enqueuePendingAnalysis } from '../src/analysis/queue';
import { prisma } from '../src/db';

enqueuePendingAnalysis()
  .then(({ reviews, messages }) =>
    console.log(`Queued ${reviews} reviews in ${messages} messages.`),
  )
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
