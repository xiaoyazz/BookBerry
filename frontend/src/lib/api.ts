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
};
