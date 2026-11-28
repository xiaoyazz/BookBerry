import type { RatingCount } from '../../lib/api';
import { HorizontalBars } from './HorizontalBars';

export function RatingBars({ ratings }: { ratings: RatingCount[] }) {
  const total = ratings.reduce((sum, r) => sum + r.count, 0);
  return (
    <HorizontalBars
      rows={ratings.map((r) => ({
        label: `${r.rating} star${r.rating === 1 ? '' : 's'}`,
        value: r.count,
        display: r.count.toLocaleString(),
        title: total ? `${Math.round((r.count / total) * 100)}% of reviews` : undefined,
      }))}
    />
  );
}
