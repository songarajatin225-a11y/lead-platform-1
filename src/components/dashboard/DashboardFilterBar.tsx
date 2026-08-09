'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTransition } from 'react';
import type { IndustryRow } from '@/lib/database.types';
import { PRIORITIES } from '@/lib/constants';

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'exhibition', label: 'Exhibition' },
  { value: 'custom', label: 'Custom' },
];

/** Filters sit in one row above the charts and drive every panel at once. */
export function DashboardFilterBar({
  industries,
  owners,
  showOwnerFilter,
}: {
  industries: IndustryRow[];
  owners: { id: string; full_name: string }[];
  showOwnerFilter: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [, startTransition] = useTransition();

  const range = params.get('range') ?? 'exhibition';

  function apply(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);

    // Leaving the custom range clears its bounds, otherwise a stale from/to
    // silently keeps filtering after the user switches back to "Exhibition".
    if (key === 'range' && value !== 'custom') {
      next.delete('from');
      next.delete('to');
    }
    startTransition(() => router.replace(`${pathname}?${next.toString()}`));
  }

  return (
    <div className="space-y-2 no-print">
      <div className="flex flex-wrap gap-1.5">
        {RANGES.map((r) => {
          const active = range === r.value;
          return (
            <button
              key={r.value}
              type="button"
              onClick={() => apply('range', r.value)}
              aria-pressed={active}
              className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition-colors ${
                active
                  ? 'border-beam-400/50 bg-beam-400/10 text-beam-300'
                  : 'border-ink-600 bg-ink-850 text-mist-500'
              }`}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {range === 'custom' && (
          <div className="grid grid-cols-2 gap-2 sm:col-span-2">
            <Control label="From">
              <input
                type="date"
                value={params.get('from') ?? ''}
                onChange={(e) => apply('from', e.target.value)}
                className={inputClass}
              />
            </Control>
            <Control label="To">
              <input
                type="date"
                value={params.get('to') ?? ''}
                onChange={(e) => apply('to', e.target.value)}
                className={inputClass}
              />
            </Control>
          </div>
        )}

        <Control label="Industry">
          <select
            value={params.get('industry') ?? ''}
            onChange={(e) => apply('industry', e.target.value)}
            className={inputClass}
          >
            <option value="">All industries</option>
            {industries.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </Control>

        <Control label="Priority">
          <select
            value={params.get('priority') ?? ''}
            onChange={(e) => apply('priority', e.target.value)}
            className={inputClass}
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </Control>

        {showOwnerFilter && (
          <Control label="Salesperson">
            <select
              value={params.get('owner') ?? ''}
              onChange={(e) => apply('owner', e.target.value)}
              className={inputClass}
            >
              <option value="">All salespeople</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.full_name}
                </option>
              ))}
            </select>
          </Control>
        )}
      </div>
    </div>
  );
}

const inputClass =
  'min-h-10 w-full rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-sm text-mist-100 focus:border-beam-400 focus:outline-none';

function Control({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-wide text-mist-500 uppercase">{label}</span>
      {children}
    </label>
  );
}
