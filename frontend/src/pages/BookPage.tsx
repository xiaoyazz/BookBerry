import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ChartCard } from '../components/charts/ChartCard';
import { RatingBars } from '../components/charts/RatingBars';
import { ReviewsByYearChart } from '../components/charts/ReviewsByYearChart';
import { SentimentBar } from '../components/charts/SentimentBar';
import { Rating } from '../components/Rating';
import { ReviewList } from '../components/ReviewList';
import { SimilarBooks } from '../components/SimilarBooks';
import { ErrorState, LoadingState } from '../components/States';
import { SyntheticBadge } from '../components/SyntheticBadge';
import { ApiError, api } from '../lib/api';
import { ratingTable, reviewsByYearTable, sentimentTable } from '../lib/charts';
import { NotFoundPage } from './NotFoundPage';

export function BookPage() {
  const id = Number(useParams().id);
  const validId = Number.isInteger(id) && id > 0;

  const book = useQuery({
    queryKey: ['book', id],
    queryFn: () => api.book(id),
    enabled: validId,
  });
  const analytics = useQuery({
    queryKey: ['book-analytics', id],
    queryFn: () => api.bookAnalytics(id),
    enabled: validId,
  });

  if (!validId || (book.error instanceof ApiError && book.error.status === 404)) {
    return <NotFoundPage />;
  }
  if (book.isPending) return <LoadingState label="Loading book…" />;
  if (book.isError)
    return <ErrorState message={book.error.message} onRetry={() => book.refetch()} />;

  const { data } = book;

  return (
    <article className="space-y-10">
      <Link to="/" className="text-sm text-muted hover:text-ink">
        ← All books
      </Link>

      <div className="grid gap-8 sm:grid-cols-[200px_1fr] md:gap-12">
        <BookCover book={data} className="w-full max-w-[200px]" priority />

        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
            {data.genres.map((genre) => (
              <span key={genre} className="rounded-full bg-accent-soft px-2.5 py-1 text-accent">
                {genre}
              </span>
            ))}
            <SyntheticBadge source={data.source} />
          </div>

          <div>
            <h1 className="font-serif text-3xl leading-tight sm:text-4xl">{data.title}</h1>
            <p className="mt-2 text-muted">
              {[data.author, data.publishedYear].filter(Boolean).join(' · ')}
            </p>
          </div>

          <p>
            <Rating value={data.ratingAvg} count={data.reviewCount} />
          </p>

          {data.description && <Description text={data.description} />}
        </div>
      </div>

      {analytics.isPending ? (
        <LoadingState label="Loading review analysis…" />
      ) : analytics.isError ? (
        <ErrorState message={analytics.error.message} onRetry={() => analytics.refetch()} />
      ) : (
        <>
          <div className="grid gap-6 md:grid-cols-2">
            <ChartCard
              title="Reader sentiment"
              description="Predicted from review text"
              table={sentimentTable(analytics.data.sentiment)}
            >
              <SentimentBar counts={analytics.data.sentiment} />
            </ChartCard>
            <ChartCard title="Star ratings" table={ratingTable(analytics.data.ratings)}>
              <RatingBars ratings={analytics.data.ratings} />
            </ChartCard>
            <ChartCard
              title="Reviews per year"
              description="The most recent year may be incomplete."
              className="md:col-span-2"
              table={reviewsByYearTable(analytics.data.reviewsByYear)}
            >
              <ReviewsByYearChart data={analytics.data.reviewsByYear} />
            </ChartCard>
          </div>
          <SimilarBooks items={analytics.data.similar} />
        </>
      )}

      <ReviewList bookId={id} counts={analytics.data?.sentiment} />
    </article>
  );
}

function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 600;
  return (
    <div className="max-w-prose">
      <p
        className={`whitespace-pre-line leading-relaxed ${long && !expanded ? 'line-clamp-6' : ''}`}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          className="mt-1 text-sm text-accent hover:underline"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
}
