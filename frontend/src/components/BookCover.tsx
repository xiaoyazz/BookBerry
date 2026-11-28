import type { Book } from '../lib/api';

// Muted, editorial tones for books without a cover image.
const coverColors = ['#1f4d3a', '#5b3a4e', '#2f4858', '#8a4b2f', '#7a6a2f', '#2e5e5a'];

type Props = {
  book: Pick<Book, 'id' | 'title' | 'author' | 'coverUrl'>;
  /** Width and other layout classes; defaults to the full width of the parent. */
  className?: string;
  /** Thumbnail size: generated covers skip the title text. */
  small?: boolean;
  /** Load immediately instead of lazily, for a cover at the top of the page. */
  priority?: boolean;
};

export function BookCover({ book, className = 'w-full', small = false, priority = false }: Props) {
  const base = `aspect-[2/3] overflow-hidden rounded-sm ${small ? '' : 'shadow-sm'} ${className}`;

  if (book.coverUrl) {
    // Decorative: the title is always shown next to the cover.
    return (
      <img
        src={book.coverUrl}
        alt=""
        loading={priority ? 'eager' : 'lazy'}
        className={`${base} bg-line object-cover`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${base} flex flex-col justify-between p-4 text-[#faf7f2]`}
      style={{ backgroundColor: coverColors[book.id % coverColors.length] }}
    >
      {!small && (
        <>
          <span className="font-serif text-lg leading-snug">{book.title}</span>
          {book.author && <span className="text-xs opacity-80">{book.author}</span>}
        </>
      )}
    </div>
  );
}
