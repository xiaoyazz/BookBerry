import { PubSub } from '@google-cloud/pubsub';
import { config } from '../config';
import { prisma } from '../db';
import { logger } from '../logger';

const pubsub = new PubSub({ projectId: config.GCP_PROJECT_ID });

const topicName = config.PUBSUB_TOPIC;
const deadLetterTopicName = `${topicName}-dlq`;
const BATCH_SIZE = 50;

export interface AnalysisJob {
  reviewIds: number[];
}

/** Publish review ids for analysis, in batches so each message is one ML request. */
export async function publishAnalysisJobs(reviewIds: number[]) {
  const topic = pubsub.topic(topicName);
  let messages = 0;
  for (let i = 0; i < reviewIds.length; i += BATCH_SIZE) {
    const job: AnalysisJob = { reviewIds: reviewIds.slice(i, i + BATCH_SIZE) };
    await topic.publishMessage({ json: job });
    messages++;
  }
  return messages;
}

/** Queue every review that has no sentiment result yet. */
export async function enqueuePendingAnalysis() {
  const pending = await prisma.review.findMany({
    where: { sentiments: { none: {} } },
    select: { id: true },
    orderBy: { id: 'asc' },
  });
  const messages = await publishAnalysisJobs(pending.map((r) => r.id));
  return { reviews: pending.length, messages };
}

/**
 * Create the topics and push subscription in the local Pub/Sub emulator.
 * In production these are created once during deployment, not by the app.
 */
export async function ensureLocalPubSub() {
  if (!config.PUBSUB_EMULATOR_HOST || !config.PUBSUB_PUSH_ENDPOINT) return;

  const [topic] = await pubsub.topic(topicName).get({ autoCreate: true });
  const [deadLetterTopic] = await pubsub.topic(deadLetterTopicName).get({ autoCreate: true });

  // Keep failed messages on a pull subscription so they can be inspected.
  await deadLetterTopic.subscription(`${deadLetterTopicName}-sub`).get({ autoCreate: true });

  const subscription = topic.subscription(`${topicName}-push`);
  const [exists] = await subscription.exists();
  if (!exists) {
    await subscription.create({
      pushConfig: { pushEndpoint: config.PUBSUB_PUSH_ENDPOINT },
      ackDeadlineSeconds: 60,
      retryPolicy: { minimumBackoff: { seconds: 5 }, maximumBackoff: { seconds: 60 } },
      deadLetterPolicy: { deadLetterTopic: deadLetterTopic.name, maxDeliveryAttempts: 5 },
    });
  }
  logger.info(`Pub/Sub emulator ready: ${topicName} -> ${config.PUBSUB_PUSH_ENDPOINT}`);
}
