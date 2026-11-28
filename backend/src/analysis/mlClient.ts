import { config } from '../config';

export type SentimentLabel = 'negative' | 'neutral' | 'positive';

export interface PredictResponse {
  modelVersion: string;
  predictions: { label: SentimentLabel; confidence: number }[];
}

export async function predictSentiment(texts: string[]): Promise<PredictResponse> {
  const res = await fetch(`${config.ML_SERVICE_URL}/predict`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!res.ok) {
    throw new Error(`ML service responded ${res.status}: ${await res.text()}`);
  }
  return res.json() as Promise<PredictResponse>;
}
