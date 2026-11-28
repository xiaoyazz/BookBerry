import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { BookCard } from '../components/BookCard';
import { BookFilters, type FilterValues } from '../components/BookFilters';
import { Pagination } from '../components/Pagination';
import { BookGridSkeleton, EmptyState, ErrorState } from '../components/States';
import { api, type BookSort } from '../lib/api';

const sorts: BookSort[] = ['rating', 'reviews', 'title', 'newest'];

export function BooksPage() {
  // Filters live in the URL so results can be shared, bookmarked, and restored with Back.
  const [params, setParams] = useSearchParams();
  const sortParam = params.get('sort') as BookSort;
  const filters: FilterValues = {
    search: params.get('search') ?? '',
    genre: params.get('genre') ?? '',
    minRating: params.get('minRating') ?? '',
    sort: sorts.includes(sortParam) ? sortParam : 'rating',
  };
  const page = Math.max(1, Number(params.get('page')) || 1);

  const books = useQuery({
    queryKey: ['books', filters, page],
    queryFn: () =>
      api.books({
        ...filters,
        minRating: filters.minRating ? Number(filters.minRating) : undefined,
        page,
      }),
    placeholderData: keepPreviousData,
  });
  const genres = useQuery({ queryKey: ['genres'], queryFn: api.genres });

  function updateParams(changes: Record<string, string>) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    });
  }

  const changeFilters = (changes: Partial<FilterValues>) => updateParams({ ...changes, page: '' });
  const clearFilters = () => setParams({});
  const changePage = (next: number) => {
    updateParams({ page: String(next) });
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-serif text-3xl">Explore books</h1>
        <p className="mt-1 text-sm text-muted">
          {books.data ? `${books.data.total.toLocaleString()} books` : ' '}
        </p>
      </header>

      <BookFilters
        values={filters}
        genres={genres.data ?? []}
        onChange={changeFilters}
        onClear={clearFilters}
      />

      {books.isPending ? (
        <BookGridSkeleton />
      ) : books.isError ? (
        <ErrorState message={books.error.message} onRetry={() => books.refetch()} />
      ) : books.data.items.length === 0 ? (
        <EmptyState title="No books match your filters">
          <button
            type="button"
            onClick={clearFilters}
            className="text-accent underline underline-offset-4"
          >
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <>
          <div
            className={`grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 ${books.isPlaceholderData ? 'opacity-60' : ''}`}
          >
            {books.data.items.map((book) => (
              <BookCard key={book.id} book={book} />
            ))}
          </div>
          <Pagination
            page={books.data.page}
            totalPages={books.data.totalPages}
            onChange={changePage}
          />
        </>
      )}
    </div>
  );
}
