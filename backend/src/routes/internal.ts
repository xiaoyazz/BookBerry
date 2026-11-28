import { Router } from 'express';
import { z } from 'zod';
import { analyzeReviews } from '../analysis/analyzeReviews';
import { requirePubSubPush } from '../auth/pubsubPush';

export const internalRouter = Router();
internalRouter.use(requirePubSubPush());

// The envelope Pub/Sub sends to push endpoints.
const pushEnvelope = z.object({
  message: z.object({ data: z.string(), messageId: z.string() }),
  subscription: z.string(),
});

const analysisJob = z.object({
  reviewIds: z.array(z.number().int().positive()).min(1).max(500),
});

/**
 * Pub/Sub push endpoint. A 2xx response acknowledges the message; any other status makes
 * Pub/Sub retry with backoff, and after 5 attempts the message moves to the dead-letter topic.
 */
internalRouter.post('/analysis', async (req, res) => {
  const { message } = pushEnvelope.parse(req.body);
  const job = analysisJob.parse(JSON.parse(Buffer.from(message.data, 'base64').toString('utf8')));

  const result = await analyzeReviews(job.reviewIds);
  req.log.info({ messageId: message.messageId, ...result }, 'Analysis job done');
  res.status(204).end();
});
