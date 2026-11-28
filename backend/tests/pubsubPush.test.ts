import express from 'express';
import request from 'supertest';
import { requirePubSubPush, type VerifyToken } from '../src/auth/pubsubPush';
import { errorHandler } from '../src/errors';

const serviceAccount = 'pubsub-push@bookberry.iam.gserviceaccount.com';

function appWith(verify: VerifyToken, audience = 'https://backend.example') {
  const app = express();
  app.post('/push', requirePubSubPush({ audience, serviceAccount, verify }), (_req, res) => {
    res.status(204).end();
  });
  app.use(errorHandler);
  return app;
}

const validToken = async () => ({ email: serviceAccount, email_verified: true }) as never;

describe('requirePubSubPush', () => {
  it('accepts a valid token from the push service account', async () => {
    const res = await request(appWith(validToken)).post('/push').set('Authorization', 'Bearer t');
    expect(res.status).toBe(204);
  });

  it('rejects requests without a token', async () => {
    expect((await request(appWith(validToken)).post('/push')).status).toBe(401);
  });

  it('rejects tokens that fail verification', async () => {
    const invalid = async () => {
      throw new Error('bad signature');
    };
    const res = await request(appWith(invalid)).post('/push').set('Authorization', 'Bearer t');
    expect(res.status).toBe(401);
  });

  it('rejects valid tokens from any other account', async () => {
    const other = async () => ({ email: 'someone@example.com', email_verified: true }) as never;
    const res = await request(appWith(other)).post('/push').set('Authorization', 'Bearer t');
    expect(res.status).toBe(403);
  });

  it('is skipped when no audience is configured (local emulator)', async () => {
    const res = await request(appWith(validToken, '')).post('/push');
    expect(res.status).toBe(204);
  });
});
