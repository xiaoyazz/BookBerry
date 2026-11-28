import type { RatingCount, SentimentCounts, SentimentLabel, YearCount } from './api';

/** Rows for a chart's table view, so no value depends on color or hover alone. */
export type TableData = { columns: string[]; rows: (string | number)[][] };

export const percent = (share: number | null) =>
  share === null ? '–' : `${Math.round(share * 100)}%`;

/** Diverging sentiment colors; label text color is chosen per fill for contrast. */
export const sentimentParts: { key: SentimentLabel; label: string; color: string; text: string }[] =
  [
    { key: 'positive', label: 'Positive', color: 'var(--sentiment-positive)', text: '#ffffff' },
    {
      key: 'neutral',
      label: 'Neutral',
      color: 'var(--sentiment-neutral)',
      text: 'var(--on-sentiment-neutral)',
    },
    { key: 'negative', label: 'Negative', color: 'var(--sentiment-negative)', text: '#ffffff' },
  ];

export function sentimentTable(counts: SentimentCounts): TableData {
  const total = counts.positive + counts.neutral + counts.negative;
  return {
    columns: ['Sentiment', 'Reviews', 'Share'],
    rows: sentimentParts.map((p) => [
      p.label,
      counts[p.key],
      total ? percent(counts[p.key] / total) : '–',
    ]),
  };
}

export function ratingTable(ratings: RatingCount[]): TableData {
  return { columns: ['Rating', 'Reviews'], rows: ratings.map((r) => [`${r.rating}★`, r.count]) };
}

export function reviewsByYearTable(data: YearCount[]): TableData {
  return {
    columns: ['Year', 'Reviews', 'Average rating'],
    rows: data.map((d) => [String(d.year), d.count, d.ratingAvg.toFixed(2)]),
  };
}
