import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { YearCount } from '../../lib/api';

const axisTick = { fill: 'var(--muted)', fontSize: 12 };
const compact = new Intl.NumberFormat('en', { notation: 'compact' });

/** Every year in the range, so gaps show as empty years rather than disappearing. */
function fillYears(data: YearCount[]) {
  if (data.length === 0) return [];
  const byYear = new Map(data.map((d) => [d.year, d]));
  const years = [];
  for (let year = data[0].year; year <= data[data.length - 1].year; year++) {
    years.push(byYear.get(year) ?? { year, count: 0, ratingAvg: 0 });
  }
  return years;
}

export function ReviewsByYearChart({ data }: { data: YearCount[] }) {
  if (data.length === 0) return <p className="text-sm text-muted">No reviews yet.</p>;

  return (
    <div className="h-56">
      <ResponsiveContainer>
        <BarChart data={fillYears(data)} margin={{ top: 8, right: 4, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis
            dataKey="year"
            tick={axisTick}
            tickLine={false}
            axisLine={{ stroke: 'var(--line)' }}
            minTickGap={16}
          />
          <YAxis
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            allowDecimals={false}
            tickFormatter={(v: number) => compact.format(v)}
          />
          <Tooltip
            cursor={{ fill: 'var(--accent-soft)' }}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const point = active ? (payload?.[0]?.payload as YearCount | undefined) : undefined;
              if (!point) return null;
              return (
                <div className="rounded-md border border-line bg-surface px-3 py-2 text-xs shadow-sm">
                  <p className="text-sm font-semibold">{point.count.toLocaleString()} reviews</p>
                  <p className="text-muted">
                    {point.year}
                    {point.count > 0 && ` · average ${point.ratingAvg.toFixed(2)}★`}
                  </p>
                </div>
              );
            }}
          />
          <Bar
            dataKey="count"
            fill="var(--chart-series)"
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
