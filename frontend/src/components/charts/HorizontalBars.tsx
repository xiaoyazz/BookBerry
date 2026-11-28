type Row = { label: string; value: number; display: string; title?: string };

/** Single-series horizontal bars with the value at each bar's tip. */
export function HorizontalBars({ rows, max }: { rows: Row[]; max?: number }) {
  const top = max ?? Math.max(...rows.map((r) => r.value), 0);

  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li
          key={row.label}
          title={row.title}
          className="grid grid-cols-[minmax(0,10rem)_1fr] items-center gap-3 text-sm"
        >
          <span className="truncate text-muted">{row.label}</span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="h-3.5 rounded-r bg-[var(--chart-series)]"
              // Leave room for the value label after the longest bar.
              style={{ width: top ? `calc((100% - 4rem) * ${row.value / top})` : 0 }}
            />
            <span className="tabular-nums">{row.display}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
