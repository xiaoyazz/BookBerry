import { Link } from 'react-router';
import type { Book } from '../lib/api';
import { BookCover } from './BookCover';
import { Rating } from './Rating';
import { SyntheticBadge } from './SyntheticBadge';

export function BookCard({ book }: { book: Book }) {
  return (
    <article className="group">
      <Link
        to={`/books/${book.id}`}
        className="block rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
      >
        <BookCover
          book={book}
          className="w-full transition-transform group-hover:-translate-y-0.5"
        />
        <h2 className="mt-3 line-clamp-2 font-serif text-base leading-snug group-hover:text-accent">
          {book.title}
        </h2>
      </Link>
      {book.author && <p className="mt-0.5 text-sm text-muted">{book.author}</p>}
      <p className="mt-2 text-sm">
        <Rating value={book.ratingAvg} count={book.reviewCount} />
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        {book.genres[0] && <span>{book.genres[0]}</span>}
        <SyntheticBadge source={book.source} />
      </div>
    </article>
  );
}
