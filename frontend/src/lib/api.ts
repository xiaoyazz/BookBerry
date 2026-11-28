export type DataSource = 'SYNTHETIC' | 'AMAZON_2023';

export interface Book {
  id: number;
  title: string;
  author: string | null;
  description: string | null;
  genres: string[];
  coverUrl: string | null;
  publishedYear: number | null;
  ratingAvg: number;
  reviewCount: number;
  source: DataSource;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface Genre {
  name: string;
  count: number;
}

export type BookSort = 'rating' | 'reviews' | 'title' | 'newest';

export interface BookQuery {
  search?: string;
  genre?: string;
  minRating?: number;
  sort?: BookSort;
  page?: number;
}

export type SentimentLabel = 'positive' | 'neutral' | 'negative';
export type SentimentCounts = Record<SentimentLabel, number>;
export interface RatingCount {
  rating: number;
  count: number;
}
export interface YearCount {
  year: number;
  count: number;
  ratingAvg: number;
}

export interface Analytics {
  totals: { books: number; reviews: number; ratingAvg: number | null };
  sentiment: SentimentCounts;
  ratings: RatingCount[];
  reviewsByYear: YearCount[];
  genres: {
    genre: string;
    books: number;
    reviews: number;
    ratingAvg: number;
    positiveShare: number | null;
  }[];
  topRated: Book[];
  topRatedMinReviews: number;
  modelVersion: string | null;
}

export interface SimilarBook {
  book: Book;
  score: number;
  sharedGenres: string[];
  sharedTerms: string[];
}

export interface BookAnalytics {
  ratings: RatingCount[];
  sentiment: SentimentCounts;
  reviewsByYear: YearCount[];
  similar: SimilarBook[];
}

export interface Review {
  id: number;
  rating: number;
  title: string | null;
  text: string;
  reviewedAt: string;
  helpfulVotes: number;
  verifiedPurchase: boolean;
  sentiment: { label: SentimentLabel; confidence: number } | null;
}

export interface ReviewQuery {
  sentiment?: SentimentLabel;
  sort?: 'helpful' | 'recent';
  page?: number;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function get<T>(path: string, params: object = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const url = query.size ? `/api${path}?${query}` : `/api${path}`;

  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new ApiError(res.status, body?.error ?? `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  books: (query: BookQuery) => get<Page<Book>>('/books', query),
  book: (id: number) => get<Book>(`/books/${id}`),
  genres: () => get<Genre[]>('/books/genres'),
  mainGenres: () => get<Genre[]>('/books/genres', { main: true }),
  bookAnalytics: (id: number) => get<BookAnalytics>(`/books/${id}/analytics`),
  bookReviews: (id: number, query: ReviewQuery) =>
    get<Page<Review> & { modelVersion: string | null }>(`/books/${id}/reviews`, query),
  analytics: (genre?: string) => get<Analytics>('/analytics', { genre }),
};
