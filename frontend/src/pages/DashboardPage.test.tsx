import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import type { Analytics } from '../lib/api';
import { makeBook, mockApi, renderWithProviders } from '../test/utils';
import { DashboardPage } from './DashboardPage';

const analytics: Analytics = {
  totals: { books: 12, reviews: 3400, ratingAvg: 4.21 },
  sentiment: { positive: 2720, neutral: 340, negative: 340 },
  ratings: [
    { rating: 5, count: 2000 },
    { rating: 4, count: 700 },
    { rating: 3, count: 340 },
    { rating: 2, count: 160 },
    { rating: 1, count: 200 },
  ],
  reviewsByYear: [{ year: 2022, count: 3400, ratingAvg: 4.21 }],
  genres: [{ genre: 'Romance', books: 12, reviews: 3400, ratingAvg: 4.21, positiveShare: 0.8 }],
  topRated: [makeBook({ title: 'The Best One' })],
  topRatedMinReviews: 50,
  modelVersion: 'sentiment-test',
};

describe('DashboardPage', () => {
  it('shows totals, charts, and top rated books', async () => {
    mockApi({ '/api/analytics': analytics, '/api/books/genres': [{ name: 'Romance', count: 12 }] });

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText('3,400')).toBeInTheDocument();
    expect(screen.getByText('4.21★')).toBeInTheDocument();
    // 80% positive: the stat tile, the sentiment bar, and the genre bar.
    expect(screen.getAllByText('80%')).toHaveLength(3);
    expect(screen.getByRole('link', { name: /The Best One/ })).toBeInTheDocument();
  });

  it('applies the genre filter to the analytics request', async () => {
    const fetchMock = mockApi({
      '/api/analytics': analytics,
      '/api/books/genres': [{ name: 'Romance', count: 12 }],
    });
    renderWithProviders(<DashboardPage />);
    await screen.findByRole('option', { name: 'Romance' });

    await userEvent.selectOptions(screen.getByLabelText('Genre'), 'Romance');

    expect(fetchMock.mock.calls.at(-1)?.[0]).toBe('/api/analytics?genre=Romance');
    expect(await screen.findByText('Subgenres of Romance')).toBeInTheDocument();
  });
});
