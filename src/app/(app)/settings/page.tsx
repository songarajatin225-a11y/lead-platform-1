'use client';

import Link from 'next/link';
import { useAsync } from '@/lib/client/useAsync';
import {
  getScoringRules,
  getStoredExhibitionId,
  listExhibitions,
  resolveExhibition,
} from '@/lib/client/queries';
import { formatDate } from '@/lib/format';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { TealLogo } from '@/components/brand/TealLogo';
import { Field, PageHeader, SectionCard } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { ScoringEditor } from '@/components/admin/ScoringEditor';

export default function SettingsPage() {
  return (
    <AuthGuard roles={['admin']}>
      <Settings />
    </AuthGuard>
  );
}

function Settings() {
  const state = useAsync(async () => {
    const [rules, exhibitions] = await Promise.all([getScoringRules(), listExhibitions()]);
    return { rules, exhibition: resolveExhibition(exhibitions, getStoredExhibitionId()) };
  }, []);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <PageHeader title="Settings" subtitle="Platform configuration" />

      <Loaded state={state} label="Loading settings">
        {({ rules, exhibition }) => (
          <>
            <SectionCard
              title="Lead Scoring"
              description="Points awarded per criterion. Scores are always clamped to 0–100."
            >
              <ScoringEditor rules={rules} onChanged={state.reload} />
            </SectionCard>

            <SectionCard
              title="Current Exhibition"
              action={
                <Link href="/exhibitions/" className="text-xs font-medium text-beam-300">
                  Manage
                </Link>
              }
            >
              {exhibition ? (
                <dl className="grid grid-cols-2 gap-4">
                  <Field label="Name" value={exhibition.name} />
                  <Field label="Code" value={exhibition.code} />
                  <Field label="City" value={exhibition.city} />
                  <Field label="Venue" value={exhibition.venue} />
                  <Field label="Starts" value={formatDate(exhibition.start_date)} />
                  <Field label="Ends" value={formatDate(exhibition.end_date)} />
                  <Field label="Leads numbered" value={exhibition.lead_seq} />
                  <Field
                    label="Next lead ID"
                    value={`TEAL-${exhibition.code}-${String(exhibition.lead_seq + 1).padStart(5, '0')}`}
                  />
                </dl>
              ) : (
                <p className="text-sm text-ink-500">No exhibition is active.</p>
              )}
            </SectionCard>

            <SectionCard title="Company Information">
              <div className="flex flex-wrap items-center gap-5">
                <div className="rounded-lg border border-ink-700 bg-ink-900 p-4">
                  <TealLogo width={150} height={40} />
                </div>
                <div className="min-w-0 text-sm leading-relaxed text-mist-300">
                  <p className="font-medium text-mist-100">
                    Titan Engineering &amp; Automation Limited
                  </p>
                  <p className="mt-1 text-xs text-mist-500">
                    The brand mark is served from{' '}
                    <code className="text-beam-300">/public/brand/teal-logo.svg</code>. Replacing
                    that file (and <code className="text-beam-300">teal-mark.svg</code>) re-brands
                    every screen, the PWA icons and the printed reports.
                  </p>
                </div>
              </div>
            </SectionCard>

            <SectionCard title="Reference Data">
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { href: '/products/', label: 'Products', action: 'Manage' },
                  { href: '/exhibitions/', label: 'Exhibitions', action: 'Manage' },
                  { href: '/users/', label: 'Users & Roles', action: 'Manage' },
                  { href: '/audit/', label: 'Audit Log', action: 'View' },
                ].map((l) => (
                  <Link
                    key={l.href}
                    href={l.href}
                    className="flex min-h-12 items-center justify-between rounded-lg border border-ink-700 bg-ink-900 px-3.5 text-sm text-mist-100"
                  >
                    {l.label} <span className="text-mist-500">{l.action}</span>
                  </Link>
                ))}
              </div>
              <p className="mt-3 text-xs leading-relaxed text-mist-500">
                Industries, lead sources and lead statuses are seeded by migration and shared
                across every exhibition. Edit them in{' '}
                <code className="text-beam-300">supabase/migrations/0003_seed_reference.sql</code>{' '}
                so a fresh environment comes up identical to production.
              </p>
            </SectionCard>
          </>
        )}
      </Loaded>
    </div>
  );
}
