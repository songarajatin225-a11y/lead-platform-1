'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Download, Loader2, PlusCircle } from 'lucide-react';
import { canExport, useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import {
  getReferenceData,
  getStoredExhibitionId,
  listExhibitions,
  parseFilters,
  queryLeads,
  resolveExhibition,
} from '@/lib/client/queries';
import { exportLeads } from '@/lib/client/export';
import { PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { LeadFilterBar } from '@/components/leads/LeadFilterBar';
import { LeadList } from '@/components/leads/LeadList';
import { Pagination } from '@/components/ui/Pagination';

const PAGE_SIZE = 50;

export default function LeadsPage() {
  return (
    <Suspense fallback={null}>
      <Leads />
    </Suspense>
  );
}

function Leads() {
  const { user } = useSession();
  const params = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const key = params.toString();

  const state = useAsync(async () => {
    const [exhibitions, reference] = await Promise.all([listExhibitions(), getReferenceData()]);
    const exhibition = resolveExhibition(exhibitions, getStoredExhibitionId());

    const filters = {
      ...parseFilters(new URLSearchParams(key)),
      exhibitionId: exhibition?.id ?? null,
    };

    const { leads, count } = await queryLeads(filters, {
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    });

    return { exhibition, reference, leads, count, filters };
  }, [key, page]);

  return (
    <div>
      <PageHeader
        title="Leads"
        subtitle={
          state.data
            ? `${state.data.count.toLocaleString('en-IN')} lead${state.data.count === 1 ? '' : 's'}${
                state.data.exhibition ? ` · ${state.data.exhibition.name}` : ''
              }`
            : undefined
        }
        actions={
          <>
            {user && canExport(user.role) && state.data && (
              <ExportButton filters={state.data.filters} />
            )}
            <Link
              href="/leads/new/"
              className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-beam-500 px-3.5 text-sm font-semibold text-ink-950"
            >
              <PlusCircle className="size-4" aria-hidden />
              New Lead
            </Link>
          </>
        }
      />

      <Loaded state={state} label="Loading leads">
        {({ reference, leads, count }) => (
          <>
            <LeadFilterBar
              industries={reference.industries}
              products={reference.products}
              owners={reference.owners}
              showOwnerFilter={user?.role !== 'sales'}
            />
            <LeadList leads={leads} />
            <Pagination page={page} pageSize={PAGE_SIZE} total={count} />
          </>
        )}
      </Loaded>
    </div>
  );
}

function ExportButton({ filters }: { filters: Parameters<typeof exportLeads>[0] }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(format: 'csv' | 'xlsx') {
    setBusy(true);
    setError(null);
    const result = await exportLeads(filters, format);
    if (!result.ok) setError(result.error);
    setBusy(false);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('xlsx')}
          className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-ink-600 bg-ink-850 px-3.5 text-sm font-medium text-mist-100 disabled:opacity-50"
        >
          {busy ? (
            <Loader2 className="size-4 animate-spin" aria-hidden />
          ) : (
            <Download className="size-4" aria-hidden />
          )}
          Excel
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void run('csv')}
          className="inline-flex min-h-11 items-center rounded-lg border border-ink-600 bg-ink-850 px-3.5 text-sm font-medium text-mist-100 disabled:opacity-50"
        >
          CSV
        </button>
      </div>
      {error && (
        <p role="alert" className="text-xs text-hot-500">
          {error}
        </p>
      )}
    </div>
  );
}
