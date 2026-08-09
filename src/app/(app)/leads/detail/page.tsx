'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { canEditLeads, useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import {
  getLead,
  getLeadActivities,
  getLeadFollowUps,
  getReferenceData,
} from '@/lib/client/queries';
import { sourceLabel, statusLabel } from '@/lib/constants';
import { formatCurrency, formatDate, formatDateTime } from '@/lib/format';
import { Badge, EmptyState, Field, PriorityBadge, ScoreDial, SectionCard } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { LeadActions } from '@/components/leads/LeadActions';
import { FollowUpPanel } from '@/components/leads/FollowUpPanel';
import { LeadEditDialog } from '@/components/leads/LeadEditDialog';

/**
 * Lead detail.
 *
 * The id travels as a query parameter rather than a path segment: a static
 * export can only emit pages it knows at build time, and lead ids are created
 * long after the build. `/leads/detail/?id=…` is one real page that reads its
 * subject at runtime.
 */
export default function LeadDetailPage() {
  return (
    <Suspense fallback={null}>
      <LeadDetail />
    </Suspense>
  );
}

function LeadDetail() {
  const { user } = useSession();
  const params = useSearchParams();
  const id = params.get('id') ?? '';

  const state = useAsync(async () => {
    if (!id) return null;
    const [lead, activities, followUps, reference] = await Promise.all([
      getLead(id),
      getLeadActivities(id),
      getLeadFollowUps(id),
      getReferenceData(),
    ]);
    return { lead, activities, followUps, reference };
  }, [id]);

  if (!user) return null;
  const editable = canEditLeads(user.role);

  return (
    <div className="mx-auto max-w-5xl">
      <Link
        href="/leads/"
        className="mb-3 inline-flex items-center gap-1.5 text-sm text-mist-500 no-print"
      >
        <ArrowLeft className="size-4" aria-hidden />
        All leads
      </Link>

      <Loaded state={state} label="Loading lead">
        {(bundle) => {
          // RLS returns nothing for a lead outside the user's reach, which is
          // indistinguishable from "does not exist" — and should be.
          if (!bundle?.lead) {
            return (
              <EmptyState
                title="Lead not found"
                description="It may have been deleted, or it belongs to someone else's leads."
                action={
                  <Link href="/leads/" className="text-sm font-medium text-beam-300">
                    Back to all leads
                  </Link>
                }
              />
            );
          }

          const { lead, activities, followUps, reference } = bundle;
          const products = lead.lead_products?.map((lp) => lp.products).filter(Boolean) ?? [];

          return (
            <>
              <div className="mb-5 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4 sm:p-5">
                <div className="flex flex-wrap items-start gap-4">
                  <ScoreDial score={lead.lead_score} size={80} />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-xs tracking-wider text-beam-300">{lead.lead_code}</p>
                    <h1 className="mt-1 text-xl font-semibold tracking-tight text-mist-100 sm:text-2xl">
                      {lead.full_name}
                    </h1>
                    <p className="text-sm text-mist-500">
                      {lead.designation ? `${lead.designation}, ` : ''}
                      {lead.company_name}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <PriorityBadge priority={lead.priority} />
                      <Badge tone="beam">{statusLabel(lead.status)}</Badge>
                      {lead.industries?.name && <Badge>{lead.industries.name}</Badge>}
                      <Badge>{sourceLabel(lead.source)}</Badge>
                    </div>
                  </div>
                </div>
              </div>

              {editable && (
                <div className="mb-5 space-y-3 no-print">
                  <LeadActions
                    leadId={lead.id}
                    status={lead.status}
                    priority={lead.priority}
                    ownerId={lead.owner_id}
                    owners={reference.owners}
                    canAssign={user.role === 'admin'}
                    onChanged={state.reload}
                  />
                  <LeadEditDialog lead={lead} onChanged={state.reload} />
                </div>
              )}

              <div className="grid gap-4 lg:grid-cols-2">
                <SectionCard title="Contact">
                  <dl className="grid grid-cols-2 gap-4">
                    <Field label="Full Name" value={lead.full_name} />
                    <Field label="Designation" value={lead.designation} />
                    <Field
                      label="Email"
                      value={
                        lead.email ? (
                          <a href={`mailto:${lead.email}`} className="text-beam-300 break-all">
                            {lead.email}
                          </a>
                        ) : null
                      }
                    />
                    <Field
                      label="Mobile"
                      value={
                        lead.mobile ? (
                          <a href={`tel:${lead.mobile}`} className="text-beam-300">
                            {lead.mobile}
                          </a>
                        ) : null
                      }
                    />
                    <Field label="City" value={lead.city} />
                    <Field label="Country" value={lead.country} />
                    <Field
                      label="Website"
                      value={
                        lead.website ? (
                          <a
                            href={lead.website.startsWith('http') ? lead.website : `https://${lead.website}`}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="text-beam-300 break-all"
                          >
                            {lead.website}
                          </a>
                        ) : null
                      }
                    />
                    <Field label="Decision Maker" value={lead.is_decision_maker ? 'Yes' : 'No'} />
                  </dl>
                </SectionCard>

                <SectionCard title="Company">
                  <dl className="grid grid-cols-2 gap-4">
                    <Field label="Company" value={lead.company_name} />
                    <Field label="Industry" value={lead.industries?.name} />
                    <Field label="Company Type" value={lead.company_type} />
                    <Field label="Company Size" value={lead.company_size} />
                    <Field label="Production Location" value={lead.production_location} />
                    <Field label="Current Supplier" value={lead.current_supplier} />
                  </dl>
                </SectionCard>

                <SectionCard title="Product Interest">
                  {products.length > 0 ? (
                    <ul className="flex flex-wrap gap-2">
                      {products.map((p) => (
                        <li key={p!.name}>
                          <Badge tone={p!.category === 'LASER' ? 'beam' : 'neutral'}>{p!.name}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-ink-500">No products selected</p>
                  )}
                </SectionCard>

                <SectionCard title="Qualification">
                  <dl className="grid grid-cols-2 gap-4">
                    <Field label="Lead Score" value={`${lead.lead_score} / 100`} />
                    <Field label="Priority" value={<PriorityBadge priority={lead.priority} size="sm" />} />
                    <Field label="Suggested" value={lead.priority_auto} />
                    <Field label="Project Stage" value={lead.project_stage} />
                    <Field label="Timeline" value={lead.timeline} />
                    <Field label="Status" value={statusLabel(lead.status)} />
                  </dl>
                </SectionCard>

                <SectionCard title="Requirement" className="lg:col-span-2">
                  <div className="space-y-4">
                    {lead.requirement_types?.length > 0 && (
                      <ul className="flex flex-wrap gap-2">
                        {lead.requirement_types.map((r) => (
                          <li key={r}>
                            <Badge>{r}</Badge>
                          </li>
                        ))}
                      </ul>
                    )}
                    <p className="text-sm leading-relaxed whitespace-pre-wrap text-mist-300">
                      {lead.requirement_description || (
                        <span className="text-ink-500">No requirement description captured</span>
                      )}
                    </p>
                    <dl className="grid grid-cols-2 gap-4 border-t border-ink-700 pt-4 sm:grid-cols-4">
                      <Field label="Project Name" value={lead.project_name} />
                      <Field label="Application" value={lead.application} />
                      <Field label="Estimated Qty" value={lead.estimated_quantity} />
                      <Field label="Machine Qty" value={lead.expected_machine_quantity} />
                      <Field
                        label="Project Value"
                        value={formatCurrency(lead.expected_project_value, lead.currency)}
                      />
                      <Field label="Existing Technology" value={lead.existing_technology} />
                      <Field label="Target Technology" value={lead.target_technology} />
                      <Field label="Next Action" value={lead.next_action} />
                    </dl>
                  </div>
                </SectionCard>

                <SectionCard title="Ownership">
                  <dl className="grid grid-cols-2 gap-4">
                    <Field label="Owner" value={lead.users?.full_name ?? 'Unassigned'} />
                    <Field label="Source" value={sourceLabel(lead.source)} />
                    <Field label="Captured" value={formatDateTime(lead.captured_at)} />
                    <Field label="Consent Given" value={lead.consent ? 'Yes' : 'No'} />
                  </dl>
                </SectionCard>

                <div id="follow-up" className="scroll-mt-20">
                  <SectionCard title="Follow-up">
                    <FollowUpPanel
                      leadId={lead.id}
                      followUps={followUps as never[]}
                      owners={reference.owners}
                      currentUserId={user.id}
                      editable={editable}
                      onChanged={state.reload}
                    />
                  </SectionCard>
                </div>

                <SectionCard title="Notes" className="lg:col-span-2">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-mist-300">
                    {lead.notes || <span className="text-ink-500">No notes yet</span>}
                  </p>
                </SectionCard>

                <SectionCard title="Activity Timeline" className="lg:col-span-2">
                  {activities.length === 0 ? (
                    <p className="text-sm text-ink-500">No activity recorded</p>
                  ) : (
                    <ol className="space-y-0">
                      {activities.map((a, i) => {
                        const actor = (a as { users?: { full_name?: string } }).users?.full_name;
                        return (
                          <li key={a.id} className="flex gap-3">
                            <div className="flex flex-col items-center">
                              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-beam-400" aria-hidden />
                              {i < activities.length - 1 && (
                                <span className="w-px flex-1 bg-ink-700" aria-hidden />
                              )}
                            </div>
                            <div className="min-w-0 flex-1 pb-4">
                              <p className="text-sm text-mist-100">{a.title}</p>
                              {a.description && (
                                <p className="mt-0.5 text-xs whitespace-pre-wrap text-mist-500">
                                  {a.description}
                                </p>
                              )}
                              <p className="mt-1 text-[11px] text-ink-500">
                                {formatDate(a.created_at)}
                                {actor ? ` · ${actor}` : ''}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </SectionCard>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
