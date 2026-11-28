import express from 'express';
import { pinoHttp } from 'pino-http';
import { errorHandler, notFound } from './errors';
import { logger } from './logger';
import { analyticsRouter } from './routes/analytics';
import { booksRouter } from './routes/books';
import { healthRouter } from './routes/health';
import { internalRouter } from './routes/internal';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(
    pinoHttp({
      logger,
      // Log only what helps debugging. Headers can carry tokens or personal data.
      serializers: {
        req: (req) => ({ method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
    }),
  );
  app.use(express.json());

  app.use('/api/health', healthRouter);
  app.use('/api/books', booksRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/internal', internalRouter);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
