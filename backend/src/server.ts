import { ensureLocalPubSub } from './analysis/queue';
import { createApp } from './app';
import { config } from './config';
import { prisma } from './db';
import { logger } from './logger';

const server = createApp().listen(config.PORT, () => {
  logger.info(`Backend listening on port ${config.PORT}`);
  ensureLocalPubSub().catch((err) =>
    logger.error({ err }, 'Could not set up the Pub/Sub emulator'),
  );
});

// Cloud Run and Docker send SIGTERM before stopping a container.
function shutdown() {
  logger.info('Shutting down');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
