import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import {
  api,
  type Review,
  type ReviewQuery,
  type SentimentCounts,
  type SentimentLabel,
} from '../lib/api';
import { sentimentParts } from '../lib/charts';
import { Pagination } from './Pagination';
import { SentimentTag } from './SentimentTag';
import { EmptyState, ErrorState, LoadingState } from './States';

type Props = { bookId: number; counts?: SentimentCounts };

export function ReviewList({ bookId, counts }: Props) {
  const [query, setQuery] = useState<ReviewQuery>({ sort: 'helpful', page: 1 });
  const reviews = useQuery({
    queryKey: ['reviews', bookId, query],
    queryFn: () => api.bookReviews(bookId, query),
    placeholderData: keepPreviousData,
  });

  const filters: { key?: SentimentLabel; label: string }[] = [
    { label: 'All' },
    ...sentimentParts.map((p) => ({ key: p.key, label: p.label })),
  ];

  return (
    <section aria-labelledby="reviews-heading" className="space-y-4">
      <h2 id="reviews-heading" className="font-serif text-2xl">
        Reviews
      </h2>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by predicted sentiment"
          className="flex flex-wrap gap-2"
        >
          {filters.map((f) => (
            <button
              key={f.label}
              type="button"
              aria-pressed={query.sentiment === f.key}
              onClick={() => setQuery({ ...query, sentiment: f.key, page: 1 })}
              className="rounded-full border border-line px-3 py-1 text-sm aria-pressed:border-accent aria-pressed:bg-accent-soft aria-pressed:text-accent"
            >
              {f.label}
              {f.key && counts && (
                <span className="ml-1 text-muted">{counts[f.key].toLocaleString()}</span>
              )}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-sm text-muted">
          Sort
          <select
            value={query.sort}
            onChange={(e) =>
              setQuery({ ...query, sort: e.target.value as ReviewQuery['sort'], page: 1 })
            }
            className="rounded-md border border-line bg-surface px-2 py-1 text-ink"
          >
            <option value="helpful">Most helpful</option>
            <option value="recent">Newest</option>
          </select>
        </label>
      </div>

      {reviews.isPending ? (
        <LoadingState label="Loading reviews…" />
      ) : reviews.isError ? (
        <ErrorState message={reviews.error.message} onRetry={() => reviews.refetch()} />
      ) : reviews.data.items.length === 0 ? (
        <EmptyState title="No reviews match this filter" />
      ) : (
        <>
          <ul className={`divide-y divide-line ${reviews.isPlaceholderData ? 'opacity-60' : ''}`}>
            {reviews.data.items.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
          </ul>
          <Pagination
            page={reviews.data.page}
            totalPages={reviews.data.totalPages}
            onChange={(page) => setQuery({ ...query, page })}
          />
        </>
      )}
    </section>
  );
}

function ReviewItem({ review }: { review: Review }) {
  const [expanded, setExpanded] = useState(false);
  const long = review.text.length > 400;
  const date = new Date(review.reviewedAt).toLocaleDateString('en', {
    year: 'numeric',
    month: 'short',
  });

  return (
    <li className="space-y-2 py-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span
          aria-label={`${review.rating} out of 5 stars`}
          className="text-amber-600 dark:text-amber-400"
        >
          <span aria-hidden="true">
            {'★'.repeat(review.rating)}
            <span className="text-line">{'★'.repeat(5 - review.rating)}</span>
          </span>
        </span>
        {review.title && <span className="font-medium">{review.title}</span>}
      </div>
      <p
        className={`whitespace-pre-line text-sm leading-relaxed ${long && !expanded ? 'line-clamp-5' : ''}`}
      >
        {review.text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="text-xs text-accent hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
        <SentimentTag sentiment={review.sentiment} />
        <span>{date}</span>
        {review.verifiedPurchase && <span>Verified purchase</span>}
        {review.helpfulVotes > 0 && (
          <span>{review.helpfulVotes.toLocaleString()} found helpful</span>
        )}
      </div>
    </li>
  );
}
