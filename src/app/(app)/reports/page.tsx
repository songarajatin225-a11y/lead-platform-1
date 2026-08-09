'use client';

import { Suspense } from 'react';
import { useAsync } from '@/lib/client/useAsync';
import { fetchAnalyticsLeads, getStoredExhibitionId, listExhibitions, resolveExhibition } from '@/lib/client/queries';
import { computeMetrics } from '@/lib/analytics';
import { formatCompactCurrency, formatDate } from '@/lib/format';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { TealLogo } from '@/components/brand/TealLogo';
import { KpiCard, PageHeader, SectionCard } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { CategoryBars, ChartCard, PriorityDonut } from '@/components/charts/Charts';
import { ReportToolbar } from '@/components/reports/ReportToolbar';

export default function ReportsPage() {
  return (
    <AuthGuard roles={['admin', 'management']}>
      <Suspense fallback={null}>
        <Reports />
      </Suspense>
    </AuthGuard>
  );
}

function Reports() {
  const state = useAsync(async () => {
    const exhibitions = await listExhibitions();
    const exhibition = resolveExhibition(exhibitions, getStoredExhibitionId());
    const leads = await fetchAnalyticsLeads({ exhibitionId: exhibition?.id ?? null });
    return { exhibition, leads };
  }, []);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="no-print">
        <PageHeader
          title="Exhibition Report"
          subtitle={state.data?.exhibition?.name ?? 'No exhibition selected'}
          actions={<ReportToolbar exhibitionId={state.data?.exhibition?.id ?? null} />}
        />
      </div>

      <Loaded state={state} label="Building report">
        {({ exhibition, leads }) => {
          const m = computeMetrics(leads);

          return (
            <>
              <div className="mb-6 hidden items-center justify-between border-b border-ink-700 pb-4 print:flex">
                <TealLogo width={140} height={37} />
                <div className="text-right">
                  <p className="text-sm font-semibold">Exhibition Report</p>
                  <p className="text-xs">
                    {exhibition?.name}
                    {exhibition?.city ? ` · ${exhibition.city}` : ''}
                  </p>
                  <p className="text-xs">Generated {formatDate(new Date())}</p>
                </div>
              </div>

              <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <KpiCard label="Total Leads" value={m.total} hint="Visitors captured" />
                <KpiCard label="Qualified" value={m.qualified} hint="Beyond first contact" />
                <KpiCard label="Hot Leads" value={m.hot} tone="hot" />
                <KpiCard label="POC Opportunities" value={m.poc} tone="beam" />
                <KpiCard label="RFQ Opportunities" value={m.rfq} tone="beam" />
                <KpiCard label="Warm Leads" value={m.warm} tone="warm" />
                <KpiCard label="Cold Leads" value={m.cold} tone="cold" />
                <KpiCard
                  label="Potential Projects"
                  value={formatCompactCurrency(m.pipelineValue)}
                  hint="Estimated value"
                />
              </section>

              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <ChartCard title="Product Interest" data={m.byProduct} height={260}>
                  <CategoryBars data={m.byProduct} />
                </ChartCard>
                <ChartCard title="Industry Split" data={m.byIndustry} height={260}>
                  <CategoryBars data={m.byIndustry} />
                </ChartCard>
                <ChartCard title="Priority Distribution" data={m.byPriority} height={240}>
                  <PriorityDonut data={m.byPriority} />
                </ChartCard>
                <ChartCard title="Lead Status Funnel" data={m.funnel} height={240}>
                  <CategoryBars data={m.funnel} />
                </ChartCard>
                <div className="lg:col-span-2">
                  <ChartCard title="Salesperson Performance" data={m.bySalesperson} height={240}>
                    <CategoryBars data={m.bySalesperson} />
                  </ChartCard>
                </div>
              </div>

              <div className="mt-4">
                <SectionCard
                  title="Summary"
                  description={exhibition ? `${exhibition.name} — as at ${formatDate(new Date())}` : undefined}
                >
                  <p className="text-sm leading-relaxed text-mist-300">
                    TEAL captured <strong className="text-mist-100">{m.total}</strong> leads at this
                    exhibition, of which <strong className="text-mist-100">{m.qualified}</strong>{' '}
                    progressed beyond first contact and{' '}
                    <strong className="text-hot-500">{m.hot}</strong> were rated hot. There{' '}
                    {m.poc === 1 ? 'is' : 'are'} <strong className="text-mist-100">{m.poc}</strong>{' '}
                    proof-of-concept {m.poc === 1 ? 'opportunity' : 'opportunities'} and{' '}
                    <strong className="text-mist-100">{m.rfq}</strong> active RFQ
                    {m.rfq === 1 ? '' : 's'}, representing an estimated{' '}
                    <strong className="text-beam-300">{formatCompactCurrency(m.pipelineValue)}</strong>{' '}
                    of potential project value.
                  </p>
                </SectionCard>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
