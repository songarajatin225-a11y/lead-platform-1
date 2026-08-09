import Link from 'next/link';
import { statusLabel } from '@/lib/constants';
import type { LeadWithRelations } from '@/lib/client/queries';
import { Badge, EmptyState, PriorityBadge } from '@/components/ui/display';
import { formatDate } from '@/lib/format';

/**
 * Two presentations of the same data: stacked cards under `lg`, a dense table
 * above it. A booth phone and an office laptop want genuinely different
 * layouts, and a single responsive table serves neither well.
 */
export function LeadList({ leads }: { leads: LeadWithRelations[] }) {
  if (leads.length === 0) {
    return (
      <EmptyState
        title="No leads match these filters"
        description="Adjust the search or filters, or capture a new lead at the booth."
      />
    );
  }

  return (
    <>
      {/* mobile / tablet */}
      <ul className="space-y-2 lg:hidden">
        {leads.map((lead) => (
          <li key={lead.id}>
            <Link
              href={`/leads/detail/?id=${lead.id}`}
              className="block rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-3.5 active:bg-ink-800"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-mist-100">{lead.full_name}</p>
                  <p className="truncate text-xs text-mist-500">{lead.company_name}</p>
                </div>
                <PriorityBadge priority={lead.priority} size="sm" />
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] tracking-wider text-beam-300">
                  {lead.lead_code}
                </span>
                <span className="text-ink-600" aria-hidden>
                  ·
                </span>
                <span className="text-[11px] text-mist-500">{statusLabel(lead.status)}</span>
                {lead.industries?.name && (
                  <>
                    <span className="text-ink-600" aria-hidden>
                      ·
                    </span>
                    <span className="text-[11px] text-mist-500">{lead.industries.name}</span>
                  </>
                )}
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-ink-700 pt-2.5">
                <span className="truncate text-[11px] text-mist-500">
                  {lead.users?.full_name ?? 'Unassigned'}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-mist-500">
                  Score {lead.lead_score} · {formatDate(lead.created_at)}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      {/* desktop */}
      <div className="hidden overflow-x-auto rounded-[var(--radius-card)] border border-ink-700 lg:block">
        <table className="w-full min-w-[64rem] text-left text-sm">
          <thead className="bg-ink-900 text-[11px] tracking-wide text-mist-500 uppercase">
            <tr>
              <Th>Lead ID</Th>
              <Th>Name</Th>
              <Th>Company</Th>
              <Th>Industry</Th>
              <Th>Product Interest</Th>
              <Th className="text-right">Score</Th>
              <Th>Priority</Th>
              <Th>Status</Th>
              <Th>Owner</Th>
              <Th>Created</Th>
              <Th>Next Follow-up</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-700">
            {leads.map((lead) => {
              const productNames = lead.lead_products
                ?.map((lp) => lp.products?.name)
                .filter(Boolean) as string[];

              return (
                <tr key={lead.id} className="transition-colors hover:bg-ink-850">
                  <Td>
                    <Link
                      href={`/leads/detail/?id=${lead.id}`}
                      className="font-mono text-xs tracking-wider text-beam-300 hover:underline"
                    >
                      {lead.lead_code}
                    </Link>
                  </Td>
                  <Td className="font-medium text-mist-100">{lead.full_name}</Td>
                  <Td>{lead.company_name}</Td>
                  <Td>{lead.industries?.name ?? '—'}</Td>
                  <Td>
                    {productNames?.length ? (
                      <span className="flex flex-wrap gap-1">
                        {productNames.slice(0, 2).map((n) => (
                          <Badge key={n}>{n}</Badge>
                        ))}
                        {productNames.length > 2 && <Badge>+{productNames.length - 2}</Badge>}
                      </span>
                    ) : (
                      '—'
                    )}
                  </Td>
                  <Td className="text-right tabular-nums">{lead.lead_score}</Td>
                  <Td>
                    <PriorityBadge priority={lead.priority} size="sm" />
                  </Td>
                  <Td>{statusLabel(lead.status)}</Td>
                  <Td>{lead.users?.full_name ?? '—'}</Td>
                  <Td className="whitespace-nowrap">{formatDate(lead.created_at)}</Td>
                  <Td className="whitespace-nowrap">
                    {lead.next_follow_up_date ? formatDate(lead.next_follow_up_date) : '—'}
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Th({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <th className={`px-3 py-2.5 font-medium whitespace-nowrap ${className}`}>{children}</th>;
}

function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2.5 text-mist-300 ${className}`}>{children}</td>;
}
