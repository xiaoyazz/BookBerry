import { Link } from 'react-router';
import type { SimilarBook } from '../lib/api';
import { BookCover } from './BookCover';

export function SimilarBooks({ items }: { items: SimilarBook[] }) {
  if (items.length === 0) return null;

  return (
    <section aria-labelledby="similar-heading" className="space-y-4">
      <div>
        <h2 id="similar-heading" className="font-serif text-2xl">
          Similar books
        </h2>
        <p className="mt-0.5 text-xs text-muted">
          Matched on description, genres, and what readers talk about in reviews.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 lg:grid-cols-6">
        {items.map(({ book, score, sharedGenres, sharedTerms }) => (
          <li key={book.id}>
            <Link to={`/books/${book.id}`} className="group block">
              <BookCover book={book} className="w-full" />
              <span className="mt-2 line-clamp-2 block font-serif text-sm leading-snug group-hover:text-accent">
                {book.title}
              </span>
            </Link>
            <p className="mt-1 text-xs text-muted">
              {sharedTerms.length > 0
                ? `Readers of both mention ${sharedTerms.map((t) => `“${t}”`).join(', ')}`
                : sharedGenres.length > 0
                  ? `Both in ${sharedGenres[0]}`
                  : 'Similar description'}
            </p>
            <p className="mt-1 text-[11px] text-muted">Similarity {score.toFixed(2)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
