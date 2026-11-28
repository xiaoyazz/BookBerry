import type { SentimentCounts } from '../../lib/api';
import { percent, sentimentParts } from '../../lib/charts';

/** Blocks narrower than this skip the inline percentage; the table view still has it. */
const MIN_LABEL_SHARE = 0.12;

/** One whole split into parts: a tall segmented bar with a legend in the same order. */
export function SentimentBar({ counts }: { counts: SentimentCounts }) {
  const total = counts.positive + counts.neutral + counts.negative;
  if (total === 0) return <p className="text-sm text-muted">No sentiment results yet.</p>;

  const parts = sentimentParts.map((p) => ({
    ...p,
    count: counts[p.key],
    share: counts[p.key] / total,
  }));
  const summary = parts
    .map((p) => `${p.label} ${percent(p.share)} (${p.count.toLocaleString()} reviews)`)
    .join(', ');

  return (
    <div>
      <div role="img" aria-label={`Sentiment: ${summary}`} className="flex h-7 gap-0.5">
        {parts
          .filter((p) => p.count > 0)
          .map((p) => (
            <div
              key={p.key}
              title={`${p.label}: ${percent(p.share)} (${p.count.toLocaleString()} reviews)`}
              className="flex items-center rounded px-1.5 text-xs font-medium"
              style={{ width: `${p.share * 100}%`, backgroundColor: p.color, color: p.text }}
            >
              {p.share >= MIN_LABEL_SHARE && percent(p.share)}
            </div>
          ))}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted">
        {parts.map((p) => (
          <li key={p.key} className="flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-2.5 rounded-sm"
              style={{ backgroundColor: p.color }}
            />
            <span className="text-ink">{p.label}</span>
            {p.count.toLocaleString()}
          </li>
        ))}
      </ul>
    </div>
  );
}
