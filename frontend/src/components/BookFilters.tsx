import type { FormEvent, ReactNode } from 'react';
import type { BookSort, Genre } from '../lib/api';

export type FilterValues = { search: string; genre: string; minRating: string; sort: BookSort };

type Props = {
  values: FilterValues;
  genres: Genre[];
  onChange: (changes: Partial<FilterValues>) => void;
  onClear: () => void;
};

const field =
  'rounded-md border border-line bg-surface px-3 py-2 text-sm focus:outline-2 focus:outline-accent';

export function BookFilters({ values, genres, onChange, onClear }: Props) {
  const hasFilters = values.search || values.genre || values.minRating;

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const search = new FormData(event.currentTarget).get('search');
    onChange({ search: String(search ?? '').trim() });
  }

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
      <form role="search" onSubmit={submitSearch} className="flex flex-1 gap-2">
        <label className="sr-only" htmlFor="search">
          Search by title or author
        </label>
        {/* Keyed on the current search so "Clear filters" also resets the input. */}
        <input
          key={values.search}
          id="search"
          name="search"
          type="search"
          defaultValue={values.search}
          placeholder="Search by title or author"
          className={`${field} min-w-0 flex-1`}
        />
        <button type="submit" className="rounded-md bg-accent px-4 py-2 text-sm text-on-accent">
          Search
        </button>
      </form>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex">
        <Select label="Genre" value={values.genre} onChange={(genre) => onChange({ genre })}>
          <option value="">All genres</option>
          {genres.map((g) => (
            <option key={g.name} value={g.name}>
              {g.name} ({g.count})
            </option>
          ))}
        </Select>
        <Select
          label="Rating"
          value={values.minRating}
          onChange={(minRating) => onChange({ minRating })}
        >
          <option value="">Any rating</option>
          <option value="4">4★ and up</option>
          <option value="3">3★ and up</option>
          <option value="2">2★ and up</option>
        </Select>
        <Select
          label="Sort by"
          value={values.sort}
          onChange={(sort) => onChange({ sort: sort as BookSort })}
        >
          <option value="rating">Top rated</option>
          <option value="reviews">Most reviewed</option>
          <option value="newest">Newest</option>
          <option value="title">Title A–Z</option>
        </Select>
      </div>

      {hasFilters && (
        <button
          type="button"
          onClick={onClear}
          className="text-sm text-accent underline-offset-4 hover:underline lg:pb-2"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

type SelectProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
};

function Select({ label, value, onChange, children }: SelectProps) {
  return (
    <label className="flex flex-col gap-1 text-xs text-muted">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${field} text-ink`}
      >
        {children}
      </select>
    </label>
  );
}
