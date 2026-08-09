'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import { getStoredExhibitionId, listExhibitions, resolveExhibition } from '@/lib/client/queries';
import { PageHeader, SectionCard } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { QrPanel } from '@/components/admin/QrPanel';

export default function QrPage() {
  return (
    <Suspense fallback={null}>
      <Qr />
    </Suspense>
  );
}

function Qr() {
  const { user } = useSession();
  const params = useSearchParams();
  const codeParam = params.get('code');

  const state = useAsync(async () => {
    const exhibitions = await listExhibitions();
    return resolveExhibition(exhibitions, getStoredExhibitionId());
  }, []);

  // Derived from the live location so a printed code points at whatever host
  // the app is actually served from, including the GitHub Pages base path.
  const origin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}`
      : '';

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="QR Codes"
        subtitle="Print these for the booth. Visitors scan to submit their own details."
      />

      <Loaded state={state} label="Loading exhibition">
        {(exhibition) => {
          const code = codeParam ?? exhibition?.code;
          const visitorUrl = code ? `${origin}/v/?code=${code}` : null;
          const personalUrl =
            code && user?.qrToken ? `${origin}/v/?code=${code}&ref=${user.qrToken}` : null;

          return (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <SectionCard
                  title="Scan to Share TEAL"
                  description="General booth code — anyone can submit an enquiry"
                >
                  {visitorUrl ? (
                    <QrPanel url={visitorUrl} caption={code!} />
                  ) : (
                    <p className="text-sm text-ink-500">
                      Create and activate an exhibition to generate a visitor code.
                    </p>
                  )}
                </SectionCard>

                <SectionCard title="My Personal QR" description="Attributes the enquiry to you">
                  {personalUrl ? (
                    <QrPanel url={personalUrl} caption={user!.fullName} />
                  ) : (
                    <p className="text-sm text-ink-500">
                      No personal QR token is set on your profile. An administrator can add one so
                      enquiries scanned from your badge are attributed to you.
                    </p>
                  )}
                </SectionCard>
              </div>

              <div className="mt-4">
                <SectionCard title="How this works">
                  <ul className="space-y-2 text-sm leading-relaxed text-mist-300">
                    <li>
                      Visitors who scan land on a short public form. Nothing else in the platform is
                      reachable from that link — it cannot read leads or user records.
                    </li>
                    <li>
                      Submissions arrive with source{' '}
                      <span className="font-medium text-beam-300">Visitor QR</span>, status{' '}
                      <span className="font-medium text-beam-300">New</span> and no owner, so they
                      are easy to triage separately from booth-captured leads.
                    </li>
                    <li>Priority and lead score are always assigned by TEAL, never by the submitter.</li>
                  </ul>
                </SectionCard>
              </div>
            </>
          );
        }}
      </Loaded>
    </div>
  );
}
