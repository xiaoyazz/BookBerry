import type { DataSource } from '../lib/api';

export function SyntheticBadge({ source }: { source: DataSource }) {
  if (source !== 'SYNTHETIC') return null;

  return (
    <span
      title="Invented demo data, not real reader reviews"
      className="inline-block rounded border border-line px-1.5 py-0.5 text-[11px] uppercase tracking-wide text-muted"
    >
      Synthetic
    </span>
  );
}
