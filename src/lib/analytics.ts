import { FUNNEL_ORDER, LEAD_STATUSES, statusLabel } from './constants';
import type { Priority } from './database.types';

/** The lead columns the dashboard aggregates. Deliberately narrow: pulling
 *  full rows for a whole exhibition would move megabytes over a venue
 *  connection to render a handful of counts. */
export interface AnalyticsLead {
  id: string;
  created_at: string;
  priority: Priority;
  status: string;
  industry_id: string | null;
  owner_id: string | null;
  project_stage: string | null;
  timeline: string | null;
  expected_project_value: number | null;
  next_follow_up_date: string | null;
  requirement_types: string[] | null;
  industries: { name: string } | null;
  users: { full_name: string } | null;
  lead_products: { products: { name: string; category: string } | null }[];
}

export interface DashboardFilters {
  exhibitionId?: string | null;
  ownerId?: string;
  industryId?: string;
  priority?: string;
  from?: string;
  to?: string;
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export interface DashboardMetrics {
  total: number;
  hot: number;
  warm: number;
  cold: number;
  today: number;
  followUpsDue: number;
  poc: number;
  rfq: number;
  qualified: number;
  pipelineValue: number;
  byDay: { label: string; value: number }[];
  byIndustry: { label: string; value: number }[];
  byProduct: { label: string; value: number }[];
  byPriority: { label: string; value: number }[];
  funnel: { label: string; value: number }[];
  bySalesperson: { label: string; value: number }[];
  followUpStatus: { label: string; value: number }[];
}

export function computeMetrics(leads: AnalyticsLead[]): DashboardMetrics {
  const today = todayISO();

  const count = (fn: (l: AnalyticsLead) => boolean) => leads.filter(fn).length;

  const tally = (pairs: (string | null | undefined)[]) => {
    const map = new Map<string, number>();
    for (const key of pairs) {
      if (!key) continue;
      map.set(key, (map.get(key) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([label, value]) => ({ label, value }))
      .sort((a, b) => b.value - a.value);
  };

  // POC and RFQ are counted from stage OR requirement, because booth staff
  // record the same intent in either field depending on how the conversation
  // went. Counting only one systematically under-reports the pipeline.
  const isPoc = (l: AnalyticsLead) =>
    l.project_stage === 'POC Required' ||
    l.status === 'poc' ||
    (l.requirement_types ?? []).includes('POC');

  const isRfq = (l: AnalyticsLead) => l.project_stage === 'RFQ Required' || l.status === 'rfq';

  /* leads per day, oldest first */
  const dayMap = new Map<string, number>();
  for (const l of leads) {
    const day = l.created_at.slice(0, 10);
    dayMap.set(day, (dayMap.get(day) ?? 0) + 1);
  }
  const byDay = [...dayMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, value]) => ({
      label: new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
      }),
      value,
    }));

  const productNames = leads.flatMap((l) =>
    (l.lead_products ?? []).map((lp) => lp.products?.name).filter(Boolean),
  ) as string[];

  const funnel = FUNNEL_ORDER.map((slug) => ({
    label: statusLabel(slug),
    value: count((l) => l.status === slug),
  }));

  const followUpStatus = [
    {
      label: 'Overdue',
      value: count((l) => Boolean(l.next_follow_up_date) && l.next_follow_up_date! < today),
    },
    { label: 'Due today', value: count((l) => l.next_follow_up_date === today) },
    {
      label: 'Upcoming',
      value: count((l) => Boolean(l.next_follow_up_date) && l.next_follow_up_date! > today),
    },
    { label: 'None set', value: count((l) => !l.next_follow_up_date) },
  ];

  return {
    total: leads.length,
    hot: count((l) => l.priority === 'HOT'),
    warm: count((l) => l.priority === 'WARM'),
    cold: count((l) => l.priority === 'COLD'),
    today: count((l) => l.created_at.slice(0, 10) === today),
    followUpsDue: count(
      (l) => Boolean(l.next_follow_up_date) && l.next_follow_up_date! <= today,
    ),
    poc: count(isPoc),
    rfq: count(isRfq),
    // "Qualified" = anything past the initial conversation: a real requirement
    // was identified, not just a badge scan.
    qualified: count(
      (l) => l.priority !== 'COLD' && l.status !== 'new' && l.status !== 'lost',
    ),
    pipelineValue: leads.reduce((sum, l) => sum + (l.expected_project_value ?? 0), 0),
    byDay,
    byIndustry: tally(leads.map((l) => l.industries?.name)),
    byProduct: tally(productNames).slice(0, 10),
    byPriority: [
      { label: 'Hot', value: count((l) => l.priority === 'HOT') },
      { label: 'Warm', value: count((l) => l.priority === 'WARM') },
      { label: 'Cold', value: count((l) => l.priority === 'COLD') },
    ],
    funnel,
    bySalesperson: tally(leads.map((l) => l.users?.full_name)).slice(0, 10),
    followUpStatus,
  };
}

export const ALL_STATUS_LABELS = LEAD_STATUSES.map((s) => s.name);
