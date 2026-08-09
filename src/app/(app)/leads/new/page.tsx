'use client';

import Link from 'next/link';
import { AlertTriangle } from 'lucide-react';
import { canAssignLeads, isReadOnly, useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import {
  getReferenceData,
  getStoredExhibitionId,
  listExhibitions,
  resolveExhibition,
  type ReferenceData,
} from '@/lib/client/queries';
import type { ExhibitionRow } from '@/lib/database.types';
import { readRef } from '@/lib/offline/store';
import { LeadCaptureForm } from '@/components/leads/LeadCaptureForm';
import { EmptyState, PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';

export default function NewLeadPage() {
  const { user } = useSession();

  /**
   * Falls back to the device mirror when the network is unavailable — this is
   * the one screen that must open on dead exhibition wifi, so it never blocks
   * on a live fetch if a cached copy of the option lists exists.
   */
  const state = useAsync(async () => {
    try {
      const [exhibitions, reference] = await Promise.all([listExhibitions(), getReferenceData()]);
      const exhibition = resolveExhibition(exhibitions, getStoredExhibitionId());
      return { exhibition, reference };
    } catch (err) {
      const [exhibitions, industries, products, owners, scoringRules] = await Promise.all([
        readRef<ExhibitionRow[]>('exhibitions'),
        readRef<ReferenceData['industries']>('industries'),
        readRef<ReferenceData['products']>('products'),
        readRef<ReferenceData['owners']>('owners'),
        readRef<ReferenceData['scoringRules']>('scoringRules'),
      ]);

      if (!exhibitions?.length || !products?.length) throw err;

      return {
        exhibition: resolveExhibition(exhibitions, getStoredExhibitionId()),
        reference: {
          industries: industries ?? [],
          products,
          owners: owners ?? [],
          scoringRules: scoringRules ?? [],
        } as ReferenceData,
      };
    }
  }, []);

  if (!user) return null;

  if (isReadOnly(user.role)) {
    return (
      <EmptyState
        title="Management accounts are read-only"
        description="Lead capture is available to booth staff and administrators. This restriction is enforced by the database, not just this screen."
        action={
          <Link href="/dashboard/" className="text-sm font-medium text-beam-300">
            Back to dashboard
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Loaded state={state} label="Preparing capture form">
        {({ exhibition, reference }) =>
          exhibition ? (
            <>
              <div className="xmode-hide">
                <PageHeader
                  title="New Lead"
                  subtitle={`${exhibition.name}${exhibition.city ? ` · ${exhibition.city}` : ''}`}
                />
              </div>

              <LeadCaptureForm
                exhibition={exhibition}
                industries={reference.industries}
                products={reference.products}
                owners={reference.owners}
                scoringRules={reference.scoringRules}
                currentUserId={user.id}
                canAssign={canAssignLeads(user.role)}
              />
            </>
          ) : (
            <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-warm-500/40 bg-warm-500/10 p-4">
              <AlertTriangle className="mt-0.5 size-5 shrink-0 text-warm-500" aria-hidden />
              <div>
                <p className="text-sm font-medium text-warm-500">No exhibition selected</p>
                <p className="mt-1 text-xs leading-relaxed text-mist-500">
                  Every lead belongs to an exhibition so results can be compared across shows. An
                  administrator needs to create one and mark it active before capture can begin.
                </p>
                {user.role === 'admin' && (
                  <Link
                    href="/exhibitions/"
                    className="mt-3 inline-block text-sm font-medium text-beam-300"
                  >
                    Create an exhibition
                  </Link>
                )}
              </div>
            </div>
          )
        }
      </Loaded>
    </div>
  );
}
