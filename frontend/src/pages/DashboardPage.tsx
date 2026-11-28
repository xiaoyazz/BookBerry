import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { BookCover } from '../components/BookCover';
import { ChartCard } from '../components/charts/ChartCard';
import { HorizontalBars } from '../components/charts/HorizontalBars';
import { RatingBars } from '../components/charts/RatingBars';
import { ReviewsByYearChart } from '../components/charts/ReviewsByYearChart';
import { SentimentBar } from '../components/charts/SentimentBar';
import { StatTile } from '../components/charts/StatTile';
import { Rating } from '../components/Rating';
import { ErrorState, LoadingState } from '../components/States';
import { api, type Analytics } from '../lib/api';
import { percent, ratingTable, reviewsByYearTable, sentimentTable } from '../lib/charts';

export function DashboardPage() {
  const [params, setParams] = useSearchParams();
  const genre = params.get('genre') ?? '';

  const genres = useQuery({ queryKey: ['genres', 'main'], queryFn: api.mainGenres });
  const analytics = useQuery({
    queryKey: ['analytics', genre],
    queryFn: () => api.analytics(genre || undefined),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl">Reader analytics</h1>
        <p className="mt-1 text-sm text-muted">
          Ratings and predicted sentiment across every imported review.
        </p>
      </header>

      {/* One filter row; it scopes every number and chart below. */}
      <label className="flex max-w-xs flex-col gap-1 text-xs text-muted">
        Genre
        <select
          value={genre}
          onChange={(e) => setParams(e.target.value ? { genre: e.target.value } : {})}
          className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink focus:outline-2 focus:outline-accent"
        >
          <option value="">All genres</option>
          {genres.data?.map((g) => (
            <option key={g.name} value={g.name}>
              {g.name}
            </option>
          ))}
        </select>
      </label>

      {analytics.isPending ? (
        <LoadingState label="Loading analytics…" />
      ) : analytics.isError ? (
        <ErrorState message={analytics.error.message} onRetry={() => analytics.refetch()} />
      ) : (
        <div className={analytics.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
          <Dashboard data={analytics.data} genre={genre} />
        </div>
      )}
    </div>
  );
}

function Dashboard({ data, genre }: { data: Analytics; genre: string }) {
  const { totals, sentiment } = data;
  const analyzed = sentiment.positive + sentiment.neutral + sentiment.negative;
  const modelNote = data.modelVersion
    ? `Predicted from review text by model ${data.modelVersion}.`
    : 'No model results yet.';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatTile label="Books" value={totals.books.toLocaleString()} />
        <StatTile label="Reviews" value={totals.reviews.toLocaleString()} />
        <StatTile
          label="Average rating"
          value={totals.ratingAvg ? `${totals.ratingAvg.toFixed(2)}★` : '–'}
          note="Across all reviews"
        />
        <StatTile
          label="Positive reviews"
          value={analyzed ? percent(sentiment.positive / analyzed) : '–'}
          note="Predicted sentiment"
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <ChartCard
          title="Reader sentiment"
          description={modelNote}
          table={sentimentTable(sentiment)}
        >
          <SentimentBar counts={sentiment} />
        </ChartCard>

        <ChartCard title="Star ratings" table={ratingTable(data.ratings)}>
          <RatingBars ratings={data.ratings} />
        </ChartCard>

        <ChartCard
          title="Reviews per year"
          description="The most recent year may be incomplete."
          className="md:col-span-2"
          table={reviewsByYearTable(data.reviewsByYear)}
        >
          <ReviewsByYearChart data={data.reviewsByYear} />
        </ChartCard>

        <ChartCard
          title={genre ? `Subgenres of ${genre}` : 'Genres'}
          description="Share of reviews predicted positive"
          table={{
            columns: ['Genre', 'Books', 'Reviews', 'Average rating', 'Positive'],
            rows: data.genres.map((g) => [
              g.genre,
              g.books,
              g.reviews,
              g.ratingAvg.toFixed(2),
              percent(g.positiveShare),
            ]),
          }}
        >
          <HorizontalBars
            max={1}
            rows={data.genres.map((g) => ({
              label: g.genre,
              value: g.positiveShare ?? 0,
              display: percent(g.positiveShare),
              title: `${g.genre}: ${g.books} books, ${g.reviews.toLocaleString()} reviews, average ${g.ratingAvg.toFixed(2)}★`,
            }))}
          />
        </ChartCard>

        <section className="rounded-lg border border-line bg-surface p-5">
          <h2 className="font-medium">Top rated</h2>
          <p className="mt-0.5 text-xs text-muted">
            Books with at least {data.topRatedMinReviews} reviews
          </p>
          {data.topRated.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No books with enough reviews yet.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {data.topRated.map((book) => (
                <li key={book.id}>
                  <Link to={`/books/${book.id}`} className="group flex items-center gap-3">
                    <BookCover book={book} className="w-10 shrink-0" small />
                    <span className="min-w-0">
                      <span className="block truncate text-sm group-hover:text-accent">
                        {book.title}
                      </span>
                      <span className="text-xs">
                        <Rating value={book.ratingAvg} count={book.reviewCount} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
