'use client';

import Link from 'next/link';
import { useAsync } from '@/lib/client/useAsync';
import { getPendingFollowUps, getStoredExhibitionId, listExhibitions, resolveExhibition } from '@/lib/client/queries';
import { formatDate, todayISO } from '@/lib/format';
import { EmptyState, PageHeader, PriorityBadge } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import type { Priority } from '@/lib/database.types';

interface FollowUpRow {
  id: string;
  due_date: string;
  action: string;
  notes: string | null;
  status: string;
  leads: {
    id: string;
    lead_code: string;
    full_name: string;
    company_name: string;
    priority: Priority;
    exhibition_id: string;
  } | null;
  users: { full_name: string } | null;
}

export default function FollowUpsPage() {
  const state = useAsync(async () => {
    const exhibitions = await listExhibitions();
    const exhibition = resolveExhibition(exhibitions, getStoredExhibitionId());
    const rows = (await getPendingFollowUps(exhibition?.id ?? null)) as unknown as FollowUpRow[];
    return { exhibition, rows };
  }, []);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Follow-ups"
        subtitle={
          state.data
            ? `${state.data.rows.length} open${state.data.exhibition ? ` · ${state.data.exhibition.name}` : ''}`
            : undefined
        }
      />

      <Loaded state={state} label="Loading follow-ups">
        {({ rows }) => {
          const today = todayISO();
          const overdue = rows.filter((f) => f.due_date < today);
          const dueToday = rows.filter((f) => f.due_date === today);
          const upcoming = rows.filter((f) => f.due_date > today);

          if (rows.length === 0) {
            return (
              <EmptyState
                title="Nothing outstanding"
                description="Follow-ups scheduled against your leads appear here, grouped by urgency."
              />
            );
          }

          return (
            <div className="space-y-6">
              <Group title="Overdue" tone="hot" items={overdue} />
              <Group title="Due Today" tone="warm" items={dueToday} />
              <Group title="Upcoming" tone="neutral" items={upcoming} />
            </div>
          );
        }}
      </Loaded>
    </div>
  );
}

function Group({
  title,
  tone,
  items,
}: {
  title: string;
  tone: 'hot' | 'warm' | 'neutral';
  items: FollowUpRow[];
}) {
  if (items.length === 0) return null;

  const accent = tone === 'hot' ? 'text-hot-500' : tone === 'warm' ? 'text-warm-500' : 'text-mist-500';

  return (
    <section>
      <h2 className={`mb-2 text-xs font-semibold tracking-widest uppercase ${accent}`}>
        {title} · {items.length}
      </h2>
      <ul className="space-y-2">
        {items.map((f) => (
          <li key={f.id}>
            <Link
              href={`/leads/detail/?id=${f.leads?.id}#follow-up`}
              className="block rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-3.5 active:bg-ink-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-mist-100">{f.action}</p>
                  <p className="truncate text-xs text-mist-500">
                    {f.leads?.full_name} · {f.leads?.company_name}
                  </p>
                </div>
                {f.leads?.priority && <PriorityBadge priority={f.leads.priority} size="sm" />}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-mist-500">
                <span className="font-mono tracking-wider text-beam-300">{f.leads?.lead_code}</span>
                <span aria-hidden>·</span>
                <span>{formatDate(f.due_date)}</span>
                {f.users?.full_name && (
                  <>
                    <span aria-hidden>·</span>
                    <span>{f.users.full_name}</span>
                  </>
                )}
              </div>

              {f.notes && <p className="mt-1.5 line-clamp-2 text-xs text-mist-500">{f.notes}</p>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
