import { GoogleAuth } from 'google-auth-library';
import { config } from '../config';

export type SentimentLabel = 'negative' | 'neutral' | 'positive';

export interface PredictResponse {
  modelVersion: string;
  predictions: { label: SentimentLabel; confidence: number }[];
}

const googleAuth = new GoogleAuth();

/** On Cloud Run the ML service is private: callers need an identity token for its URL. */
async function authHeaders(): Promise<Record<string, string>> {
  if (!config.ML_SERVICE_AUTH) return {};
  const client = await googleAuth.getIdTokenClient(config.ML_SERVICE_URL);
  return Object.fromEntries(await client.getRequestHeaders());
}

export async function predictSentiment(texts: string[]): Promise<PredictResponse> {
  const res = await fetch(`${config.ML_SERVICE_URL}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: JSON.stringify({ texts }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`ML service responded ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<PredictResponse>;
}
