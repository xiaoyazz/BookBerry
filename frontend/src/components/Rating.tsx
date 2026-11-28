type Props = { value: number; count: number };

export function Rating({ value, count }: Props) {
  if (count === 0) return <span className="text-muted">No reviews yet</span>;

  return (
    <span
      className="inline-flex items-center gap-1"
      aria-label={`Rated ${value.toFixed(1)} out of 5 from ${count} reviews`}
    >
      <span aria-hidden="true" className="text-amber-600 dark:text-amber-400">
        ★
      </span>
      <span aria-hidden="true" className="font-medium">
        {value.toFixed(1)}
      </span>
      <span aria-hidden="true" className="text-muted">
        · {count.toLocaleString()} {count === 1 ? 'review' : 'reviews'}
      </span>
    </span>
  );
}
