import type { Review } from '../lib/api';
import { sentimentParts } from '../lib/charts';

/** Below this the model is unsure; the review is flagged so a reader checks the text. */
export const LOW_CONFIDENCE = 0.6;

export function SentimentTag({ sentiment }: { sentiment: Review['sentiment'] }) {
  if (!sentiment) return <span className="text-xs text-muted">Not analyzed yet</span>;

  const part = sentimentParts.find((p) => p.key === sentiment.label)!;
  const confidence = Math.round(sentiment.confidence * 100);
  const unsure = sentiment.confidence < LOW_CONFIDENCE;

  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className="inline-flex items-center gap-1.5" title={`Model confidence ${confidence}%`}>
        <span
          aria-hidden="true"
          className="size-2 rounded-full"
          style={{ backgroundColor: part.color }}
        />
        {part.label}
        <span className="text-muted">{confidence}%</span>
      </span>
      {unsure && (
        <span
          title="The model is unsure about this review. Read the text before trusting the label."
          className="rounded border border-line px-1.5 py-0.5 text-muted"
        >
          Low confidence
        </span>
      )}
    </span>
  );
}
