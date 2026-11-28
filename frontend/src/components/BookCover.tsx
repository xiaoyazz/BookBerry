import type { Book } from '../lib/api';

// Muted, editorial tones for books without a cover image.
const coverColors = ['#1f4d3a', '#5b3a4e', '#2f4858', '#8a4b2f', '#7a6a2f', '#2e5e5a'];

type Props = { book: Pick<Book, 'id' | 'title' | 'author' | 'coverUrl'>; className?: string };

export function BookCover({ book, className = '' }: Props) {
  const base = `aspect-[2/3] w-full overflow-hidden rounded-sm shadow-sm ${className}`;

  if (book.coverUrl) {
    // Decorative: the title is always shown next to the cover.
    return <img src={book.coverUrl} alt="" loading="lazy" className={`${base} object-cover`} />;
  }

  return (
    <div
      aria-hidden="true"
      className={`${base} flex flex-col justify-between p-4 text-[#faf7f2]`}
      style={{ backgroundColor: coverColors[book.id % coverColors.length] }}
    >
      <span className="font-serif text-lg leading-snug">{book.title}</span>
      {book.author && <span className="text-xs opacity-80">{book.author}</span>}
    </div>
  );
}
