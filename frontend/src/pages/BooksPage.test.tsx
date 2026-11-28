import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { makeBook, mockApi, renderWithProviders } from '../test/utils';
import { BooksPage } from './BooksPage';

const genres = [{ name: 'Fantasy', count: 2 }];
const page = (items: unknown[]) => ({
  items,
  page: 1,
  pageSize: 12,
  total: items.length,
  totalPages: 1,
});

describe('BooksPage', () => {
  it('lists books from the API', async () => {
    mockApi({
      '/api/books': page([makeBook(), makeBook({ id: 2, title: 'The Silent River' })]),
      '/api/books/genres': genres,
    });

    renderWithProviders(<BooksPage />);

    expect(await screen.findByRole('heading', { name: 'The Silent River' })).toBeInTheDocument();
    expect(screen.getByText('2 books')).toBeInTheDocument();
  });

  it('sends search and filters to the API', async () => {
    const fetchMock = mockApi({ '/api/books': page([makeBook()]), '/api/books/genres': genres });
    renderWithProviders(<BooksPage />, { route: '/?genre=Fantasy' });

    await userEvent.type(await screen.findByRole('searchbox'), 'orchard{enter}');

    const lastUrl = fetchMock.mock.calls.at(-1)?.[0];
    expect(lastUrl).toContain('search=orchard');
    expect(lastUrl).toContain('genre=Fantasy');
  });

  it('shows an empty state when nothing matches', async () => {
    mockApi({ '/api/books': page([]), '/api/books/genres': genres });

    renderWithProviders(<BooksPage />);

    expect(await screen.findByText('No books match your filters')).toBeInTheDocument();
  });

  it('shows an error with a retry button when the API fails', async () => {
    mockApi({ '/api/books': { error: 'Database unavailable' }, '/api/books/genres': genres }, 503);

    renderWithProviders(<BooksPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Database unavailable');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});
