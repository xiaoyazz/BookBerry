import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router';
import { BookCover } from '../components/BookCover';
import { Rating } from '../components/Rating';
import { ErrorState, LoadingState } from '../components/States';
import { SyntheticBadge } from '../components/SyntheticBadge';
import { ApiError, api } from '../lib/api';
import { NotFoundPage } from './NotFoundPage';

export function BookPage() {
  const id = Number(useParams().id);
  const validId = Number.isInteger(id) && id > 0;

  const book = useQuery({
    queryKey: ['book', id],
    queryFn: () => api.book(id),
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
    <article className="space-y-8">
      <Link to="/" className="text-sm text-muted hover:text-ink">
        ← All books
      </Link>

      <div className="grid gap-8 sm:grid-cols-[200px_1fr] md:gap-12">
        <BookCover book={data} className="max-w-[200px]" />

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

          {data.description && <p className="max-w-prose leading-relaxed">{data.description}</p>}
        </div>
      </div>
    </article>
  );
}
