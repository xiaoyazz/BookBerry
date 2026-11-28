import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { sentimentTable } from '../../lib/charts';
import { SentimentTag } from '../SentimentTag';
import { ChartCard } from './ChartCard';
import { SentimentBar } from './SentimentBar';

describe('SentimentBar', () => {
  it('describes every part for screen readers and labels only blocks wide enough', () => {
    render(<SentimentBar counts={{ positive: 90, neutral: 5, negative: 5 }} />);

    expect(
      screen.getByRole('img', {
        name: 'Sentiment: Positive 90% (90 reviews), Neutral 5% (5 reviews), Negative 5% (5 reviews)',
      }),
    ).toBeInTheDocument();
    expect(screen.getByText('90%')).toBeInTheDocument();
    expect(screen.queryByText('5%')).not.toBeInTheDocument(); // Too narrow; the table has it.
  });

  it('says so when nothing has been analyzed', () => {
    render(<SentimentBar counts={{ positive: 0, neutral: 0, negative: 0 }} />);

    expect(screen.getByText('No sentiment results yet.')).toBeInTheDocument();
  });
});

describe('ChartCard', () => {
  it('switches between the chart and a table of the same values', async () => {
    const counts = { positive: 90, neutral: 5, negative: 5 };
    render(
      <ChartCard title="Reader sentiment" table={sentimentTable(counts)}>
        <SentimentBar counts={counts} />
      </ChartCard>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Show table' }));

    expect(screen.getByRole('table')).toHaveTextContent('Neutral55%');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show chart' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('SentimentTag', () => {
  it('flags predictions the model is unsure about', () => {
    const { rerender } = render(
      <SentimentTag sentiment={{ label: 'neutral', confidence: 0.45 }} />,
    );
    expect(screen.getByText('Low confidence')).toBeInTheDocument();

    rerender(<SentimentTag sentiment={{ label: 'positive', confidence: 0.93 }} />);
    expect(screen.queryByText('Low confidence')).not.toBeInTheDocument();
    expect(screen.getByText('93%')).toBeInTheDocument();
  });
});
