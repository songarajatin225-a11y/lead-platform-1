'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useMemo } from 'react';
import { useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import {
  fetchAnalyticsLeads,
  getReferenceData,
  getStoredExhibitionId,
  listExhibitions,
  resolveExhibition,
} from '@/lib/client/queries';
import { computeMetrics } from '@/lib/analytics';
import { formatCompactCurrency } from '@/lib/format';
import { KpiCard, PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { DashboardFilterBar } from '@/components/dashboard/DashboardFilterBar';
import {
  CategoryBars,
  ChartCard,
  FollowUpBars,
  PriorityDonut,
  TrendChart,
} from '@/components/charts/Charts';

function resolveRange(preset: string | undefined): { from?: string; to?: string } {
  const iso = (d: Date) => d.toISOString().slice(0, 10);
  const today = new Date();

  if (preset === 'today') return { from: iso(today), to: iso(today) };
  if (preset === 'yesterday') {
    const y = new Date(today);
    y.setDate(y.getDate() - 1);
    return { from: iso(y), to: iso(y) };
  }
  // "exhibition" means the whole show — the exhibition filter already scopes
  // the query, so no date bounds are applied.
  return {};
}

export default function DashboardPage() {
  return (
    <Suspense fallback={null}>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const { user } = useSession();
  const params = useSearchParams();

  const range = params.get('range') ?? 'exhibition';
  const owner = params.get('owner') ?? undefined;
  const industry = params.get('industry') ?? undefined;
  const priority = params.get('priority') ?? undefined;
  const from = params.get('from') ?? undefined;
  const to = params.get('to') ?? undefined;

  const state = useAsync(async () => {
    const [exhibitions, reference] = await Promise.all([listExhibitions(), getReferenceData()]);
    const exhibition = resolveExhibition(exhibitions, getStoredExhibitionId());
    const preset = resolveRange(range);

    const leads = await fetchAnalyticsLeads({
      exhibitionId: exhibition?.id ?? null,
      ownerId: owner,
      industryId: industry,
      priority,
      from: from ?? preset.from,
      to: to ?? preset.to,
    });

    return { exhibition, reference, leads };
  }, [range, owner, industry, priority, from, to]);

  const firstName = useMemo(() => user?.fullName.split(' ')[0] ?? '', [user]);

  return (
    <div>
      <PageHeader
        title={`Welcome, ${firstName}`}
        subtitle={
          state.data?.exhibition
            ? `${state.data.exhibition.name}${state.data.exhibition.city ? ` · ${state.data.exhibition.city}` : ''}`
            : 'No exhibition selected'
        }
      />

      <Loaded state={state} label="Loading dashboard">
        {({ reference, leads }) => {
          const m = computeMetrics(leads);

          return (
            <>
              <DashboardFilterBar
                industries={reference.industries}
                owners={reference.owners}
                showOwnerFilter={user?.role !== 'sales'}
              />

              <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <KpiCard label="Total Leads" value={m.total} href="/leads/" />
                <KpiCard label="Hot Leads" value={m.hot} tone="hot" href="/leads/?priority=HOT" />
                <KpiCard label="Warm Leads" value={m.warm} tone="warm" href="/leads/?priority=WARM" />
                <KpiCard label="Cold Leads" value={m.cold} tone="cold" href="/leads/?priority=COLD" />
                <KpiCard label="Today's Leads" value={m.today} tone="beam" />
                <KpiCard label="Follow-ups Due" value={m.followUpsDue} href="/follow-ups/" />
                <KpiCard label="POC Opportunities" value={m.poc} href="/leads/?stage=POC+Required" />
                <KpiCard label="RFQ Opportunities" value={m.rfq} href="/leads/?stage=RFQ+Required" />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <KpiCard label="Qualified" value={m.qualified} hint="Beyond first contact" />
                <KpiCard
                  label="Pipeline Value"
                  value={formatCompactCurrency(m.pipelineValue)}
                  tone="beam"
                  hint="Sum of expected project value"
                />
              </div>

              <div className="mt-4 grid gap-3 lg:grid-cols-2">
                <div className="lg:col-span-2">
                  <ChartCard
                    title="Leads Captured by Day"
                    subtitle="Capture volume across the exhibition"
                    data={m.byDay}
                    height={200}
                  >
                    <TrendChart data={m.byDay} />
                  </ChartCard>
                </div>

                <ChartCard title="Priority Distribution" data={m.byPriority} height={240}>
                  <PriorityDonut data={m.byPriority} />
                </ChartCard>

                <ChartCard title="Lead Status Funnel" data={m.funnel} height={240}>
                  <CategoryBars data={m.funnel} />
                </ChartCard>

                <ChartCard title="Leads by Industry" data={m.byIndustry} height={240}>
                  <CategoryBars data={m.byIndustry} />
                </ChartCard>

                <ChartCard
                  title="Leads by Product Interest"
                  subtitle="Top 10 products"
                  data={m.byProduct}
                  height={240}
                >
                  <CategoryBars data={m.byProduct} />
                </ChartCard>

                <ChartCard title="Leads by Salesperson" data={m.bySalesperson} height={240}>
                  <CategoryBars data={m.bySalesperson} />
                </ChartCard>

                <ChartCard title="Follow-up Status" data={m.followUpStatus} height={240}>
                  <FollowUpBars data={m.followUpStatus} />
                </ChartCard>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
