import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { makeBook, renderWithProviders } from '../test/utils';
import { BookCard } from './BookCard';

describe('BookCard', () => {
  it('shows the book and links to its page', () => {
    renderWithProviders(<BookCard book={makeBook()} />);

    expect(screen.getByRole('link', { name: 'The Glass Orchard' })).toHaveAttribute(
      'href',
      '/books/1',
    );
    expect(screen.getByText('Mara Calloway', { selector: 'p' })).toBeInTheDocument();
    expect(screen.getByLabelText('Rated 4.3 out of 5 from 52 reviews')).toBeInTheDocument();
    expect(screen.getByText('Fantasy')).toBeInTheDocument();
  });

  it('labels synthetic data, and only synthetic data', () => {
    const { rerender } = renderWithProviders(<BookCard book={makeBook()} />);
    expect(screen.getByText('Synthetic')).toBeInTheDocument();

    rerender(<BookCard book={makeBook({ source: 'AMAZON_2023' })} />);
    expect(screen.queryByText('Synthetic')).not.toBeInTheDocument();
  });
});
