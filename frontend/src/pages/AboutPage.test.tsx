import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/utils';
import { AboutPage } from './AboutPage';

describe('AboutPage', () => {
  it('explains the project and links to the author on GitHub', () => {
    renderWithProviders(<AboutPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'About BookBerry' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Key features' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/xiaoyazz',
    );
    expect(screen.getByRole('link', { name: 'source code for BookBerry' })).toHaveAttribute(
      'href',
      'https://github.com/xiaoyazz/BookBerry',
    );
  });
});
