import { useId, useState, type ReactNode } from 'react';
import type { TableData } from '../../lib/charts';

type Props = {
  title: string;
  description?: string;
  /** Every chart has a table view, so no value depends on color or hover alone. */
  table: TableData;
  className?: string;
  children: ReactNode;
};

export function ChartCard({ title, description, table, className = '', children }: Props) {
  const [showTable, setShowTable] = useState(false);
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={`rounded-lg border border-line bg-surface p-5 ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={headingId} className="font-medium">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        <button
          type="button"
          aria-pressed={showTable}
          onClick={() => setShowTable(!showTable)}
          className="shrink-0 rounded px-2 py-1 text-xs text-muted hover:bg-accent-soft hover:text-ink"
        >
          {showTable ? 'Show chart' : 'Show table'}
        </button>
      </div>
      <div className="mt-4">{showTable ? <DataTable {...table} /> : children}</div>
    </section>
  );
}

function DataTable({ columns, rows }: TableData) {
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            {columns.map((column, i) => (
              <th
                key={column}
                scope="col"
                className={`py-1.5 font-normal ${i > 0 ? 'text-right' : ''}`}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={String(row[0])} className="border-b border-line last:border-0">
              {row.map((cell, i) => (
                <td key={i} className={`py-1.5 ${i > 0 ? 'text-right tabular-nums' : ''}`}>
                  {typeof cell === 'number' ? cell.toLocaleString() : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
