'use client';

import { useEffect, useState, useTransition } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Filter, Search, X } from 'lucide-react';
import type { IndustryRow, ProductRow } from '@/lib/database.types';
import { LEAD_SOURCES, LEAD_STATUSES, PRIORITIES, PROJECT_STAGES } from '@/lib/constants';

interface Props {
  industries: IndustryRow[];
  products: ProductRow[];
  owners: { id: string; full_name: string }[];
  showOwnerFilter: boolean;
}

export function LeadFilterBar({ industries, products, owners, showOwnerFilter }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const [open, setOpen] = useState(false);
  const [q, setQ] = useState(params.get('q') ?? '');
  const [, startTransition] = useTransition();

  const activeCount = ['priority', 'status', 'industry', 'product', 'owner', 'stage', 'source', 'from', 'to'].filter(
    (k) => params.get(k),
  ).length;

  function apply(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    startTransition(() => router.replace(`${pathname}?${next.toString()}`));
  }

  // Debounced search — a booth tablet on venue wifi should not fire a query
  // per keystroke.
  useEffect(() => {
    const current = params.get('q') ?? '';
    if (q === current) return;

    const timer = setTimeout(() => apply('q', q.trim()), 350);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function clearAll() {
    setQ('');
    startTransition(() => router.replace(pathname));
  }

  return (
    <div className="mb-4 space-y-2 no-print">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-mist-500" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search name, company, email, mobile or lead ID"
            aria-label="Search leads"
            className="min-h-11 w-full rounded-lg border border-ink-600 bg-ink-900 pr-3 pl-9 text-mist-100 placeholder:text-ink-500 focus:border-beam-400 focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className={`flex min-h-11 shrink-0 items-center gap-2 rounded-lg border px-3 text-sm font-medium ${
            activeCount > 0
              ? 'border-beam-400/50 bg-beam-400/10 text-beam-300'
              : 'border-ink-600 bg-ink-850 text-mist-300'
          }`}
        >
          <Filter className="size-4" aria-hidden />
          <span className="hidden sm:inline">Filters</span>
          {activeCount > 0 && (
            <span className="rounded-full bg-beam-400 px-1.5 text-[10px] font-bold text-ink-950">
              {activeCount}
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="grid gap-2 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterSelect
            label="Priority"
            value={params.get('priority') ?? ''}
            onChange={(v) => apply('priority', v)}
            options={PRIORITIES.map((p) => ({ value: p, label: p }))}
          />
          <FilterSelect
            label="Status"
            value={params.get('status') ?? ''}
            onChange={(v) => apply('status', v)}
            options={LEAD_STATUSES.map((s) => ({ value: s.slug, label: s.name }))}
          />
          <FilterSelect
            label="Industry"
            value={params.get('industry') ?? ''}
            onChange={(v) => apply('industry', v)}
            options={industries.map((i) => ({ value: i.id, label: i.name }))}
          />
          <FilterSelect
            label="Product"
            value={params.get('product') ?? ''}
            onChange={(v) => apply('product', v)}
            options={products.map((p) => ({ value: p.id, label: p.name }))}
          />
          <FilterSelect
            label="Project Stage"
            value={params.get('stage') ?? ''}
            onChange={(v) => apply('stage', v)}
            options={PROJECT_STAGES.map((s) => ({ value: s, label: s }))}
          />
          <FilterSelect
            label="Source"
            value={params.get('source') ?? ''}
            onChange={(v) => apply('source', v)}
            options={LEAD_SOURCES.map((s) => ({ value: s.slug, label: s.name }))}
          />
          {showOwnerFilter && (
            <FilterSelect
              label="Owner"
              value={params.get('owner') ?? ''}
              onChange={(v) => apply('owner', v)}
              options={owners.map((o) => ({ value: o.id, label: o.full_name }))}
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            <DateInput label="From" value={params.get('from') ?? ''} onChange={(v) => apply('from', v)} />
            <DateInput label="To" value={params.get('to') ?? ''} onChange={(v) => apply('to', v)} />
          </div>

          {(activeCount > 0 || q) && (
            <button
              type="button"
              onClick={clearAll}
              className="flex min-h-11 items-center justify-center gap-2 rounded-lg border border-ink-600 text-sm text-mist-500 sm:col-span-2 lg:col-span-4"
            >
              <X className="size-4" aria-hidden />
              Clear all filters
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-wide text-mist-500 uppercase">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-mist-100 focus:border-beam-400 focus:outline-none"
      >
        <option value="">All</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function DateInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] tracking-wide text-mist-500 uppercase">{label}</span>
      <input
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-11 w-full rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-mist-100 focus:border-beam-400 focus:outline-none"
      />
    </label>
  );
}
