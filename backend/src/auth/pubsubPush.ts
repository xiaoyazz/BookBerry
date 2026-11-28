import type { RequestHandler } from 'express';
import { OAuth2Client, type TokenPayload } from 'google-auth-library';
import { config } from '../config';
import { HttpError } from '../errors';

export type VerifyToken = (token: string, audience: string) => Promise<TokenPayload | undefined>;

const googleClient = new OAuth2Client();
const verifyWithGoogle: VerifyToken = async (idToken, audience) =>
  (await googleClient.verifyIdToken({ idToken, audience })).getPayload();

/**
 * Accept a Pub/Sub push request only if it carries a valid Google-signed token issued to the
 * push subscription's service account. Skipped when no audience is configured, which config
 * validation allows only outside production (the local emulator sends no token).
 */
export function requirePubSubPush({
  audience = config.PUBSUB_PUSH_AUDIENCE,
  serviceAccount = config.PUBSUB_PUSH_SERVICE_ACCOUNT,
  verify = verifyWithGoogle,
} = {}): RequestHandler {
  return async (req, _res, next) => {
    if (!audience) return next();

    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    if (!token) throw new HttpError(401, 'Missing bearer token');

    let payload: TokenPayload | undefined;
    try {
      payload = await verify(token, audience);
    } catch {
      throw new HttpError(401, 'Invalid token');
    }
    if (!payload?.email_verified || payload.email !== serviceAccount) {
      throw new HttpError(403, 'Token is not from the Pub/Sub service account');
    }
    next();
  };
}
