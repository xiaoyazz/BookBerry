import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement, ReactNode } from 'react';
import { MemoryRouter } from 'react-router';
import { vi } from 'vitest';
import type { Book } from '../lib/api';

export function renderWithProviders(ui: ReactElement, { route = '/' } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  // A wrapper (not a parent element) so rerender() keeps the providers.
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[route]}>{children}</MemoryRouter>
    </QueryClientProvider>
  );
  return render(ui, { wrapper });
}

/** Replace fetch with a handler that maps request paths to JSON responses. */
export function mockApi(routes: Record<string, unknown>, status = 200) {
  const fetchMock = vi.fn(async (url: string) => {
    const path = url.split('?')[0];
    if (!(path in routes))
      return new Response(JSON.stringify({ error: 'Not found' }), { status: 404 });
    return new Response(JSON.stringify(routes[path]), { status });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function makeBook(overrides: Partial<Book> = {}): Book {
  return {
    id: 1,
    title: 'The Glass Orchard',
    author: 'Mara Calloway',
    description: 'A novel.',
    genres: ['Fantasy'],
    coverUrl: null,
    publishedYear: 2020,
    ratingAvg: 4.25,
    reviewCount: 52,
    source: 'SYNTHETIC',
    ...overrides,
  };
}
