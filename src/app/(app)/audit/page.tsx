'use client';

import { useAsync } from '@/lib/client/useAsync';
import { getAuditLogs } from '@/lib/client/queries';
import { formatDateTime } from '@/lib/format';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Badge, EmptyState, PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';

const ACTION_TONE: Record<string, 'neutral' | 'beam' | 'ok' | 'warm' | 'hot'> = {
  lead_created: 'ok',
  lead_updated: 'neutral',
  lead_assigned: 'beam',
  status_changed: 'beam',
  priority_changed: 'warm',
  follow_up_created: 'neutral',
  follow_up_completed: 'ok',
  lead_exported: 'hot',
};

interface AuditRow {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  actor_email: string | null;
  changes: Record<string, unknown> | null;
  created_at: string;
}

export default function AuditPage() {
  return (
    <AuthGuard roles={['admin']}>
      <Audit />
    </AuthGuard>
  );
}

function Audit() {
  const state = useAsync(async () => (await getAuditLogs()) as unknown as AuditRow[], []);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Audit Log"
        subtitle="Most recent 300 events. Entries are written by database triggers and cannot be edited from the application."
      />

      <Loaded state={state} label="Loading audit log">
        {(rows) =>
          rows.length === 0 ? (
            <EmptyState
              title="No audit entries yet"
              description="Lead creation, edits, assignment, status and priority changes, follow-ups and exports all appear here."
            />
          ) : (
            <ul className="space-y-1.5">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-ink-700 bg-ink-850/80 px-3.5 py-2.5"
                >
                  <Badge tone={ACTION_TONE[row.action] ?? 'neutral'}>
                    {row.action.replace(/_/g, ' ')}
                  </Badge>
                  <span className="min-w-0 flex-1 truncate text-xs text-mist-500">
                    {row.entity_type}
                    {row.entity_id ? ` · ${row.entity_id.slice(0, 8)}` : ''}
                    {row.actor_email ? ` · ${row.actor_email}` : ' · system'}
                    {formatChanges(row.changes)}
                  </span>
                  <span className="shrink-0 text-[11px] whitespace-nowrap text-ink-500">
                    {formatDateTime(row.created_at)}
                  </span>
                </li>
              ))}
            </ul>
          )
        }
      </Loaded>
    </div>
  );
}

function formatChanges(changes: Record<string, unknown> | null): string {
  if (!changes || typeof changes !== 'object') return '';
  const entries = Object.entries(changes).slice(0, 3);
  if (entries.length === 0) return '';
  return ` · ${entries
    .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`)
    .join(', ')}`;
}
