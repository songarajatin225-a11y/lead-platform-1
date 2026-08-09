'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { getSupabase } from '@/lib/supabase/client';
import { useAsync } from '@/lib/client/useAsync';
import { TealLockup } from '@/components/brand/TealLogo';
import { CircuitBackdrop } from '@/components/brand/CircuitBackdrop';
import { VisitorForm } from '@/components/visitor/VisitorForm';
import { PageLoading } from '@/components/ui/states';

/**
 * Public visitor enquiry form, reached by scanning the booth QR code.
 *
 * The exhibition code travels as a query parameter because a static export can
 * only emit pages known at build time, and exhibitions are created afterwards.
 *
 * No authentication: this runs as `anon`, which can read `exhibitions`,
 * `industries` and `products` and call exactly one function —
 * submit_visitor_lead. It has no read access to leads at all, so a visitor
 * cannot enumerate anyone else's submission.
 */
export default function VisitorPage() {
  return (
    <Suspense fallback={null}>
      <Visitor />
    </Suspense>
  );
}

function Visitor() {
  const params = useSearchParams();
  const code = params.get('code') ?? '';

  const state = useAsync(async () => {
    const supabase = getSupabase();

    const [{ data: exhibition }, { data: industries }, { data: products }] = await Promise.all([
      supabase
        .from('exhibitions')
        .select('id, name, code, city, is_active')
        .ilike('code', code)
        .maybeSingle(),
      supabase.from('industries').select('id, name').eq('is_active', true).order('sort_order'),
      supabase.from('products').select('id, name, category').eq('is_active', true).order('sort_order'),
    ]);

    return { exhibition, industries: industries ?? [], products: products ?? [] };
  }, [code]);

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-950">
      <CircuitBackdrop className="opacity-50" />

      <div className="relative z-10 mx-auto w-full max-w-lg px-5 py-8 safe-top safe-bottom">
        <TealLockup stacked showSubtitle={false} />

        {state.loading && <PageLoading label="Loading" />}

        {!state.loading && !state.data?.exhibition && (
          <div className="mt-8 rounded-[var(--radius-card)] border border-warm-500/40 bg-warm-500/10 p-5 text-center">
            <p className="text-sm text-warm-500">This enquiry link is not valid.</p>
            <p className="mt-1 text-xs text-mist-500">
              Please ask a member of the TEAL team for the current code.
            </p>
          </div>
        )}

        {state.data?.exhibition && (
          <>
            <div className="mt-4 text-center">
              <p className="inline-flex items-center gap-2 rounded-full border border-beam-400/30 bg-beam-400/10 px-3 py-1 text-xs font-medium text-beam-300">
                <span className="size-1.5 rounded-full bg-beam-400" aria-hidden />
                {state.data.exhibition.name}
                {state.data.exhibition.city ? ` · ${state.data.exhibition.city}` : ''}
              </p>
              <h1 className="mt-4 text-lg font-semibold tracking-tight text-mist-100">
                Tell us what you need
              </h1>
              <p className="mt-1 text-sm text-mist-500">
                Share your details and our team will follow up after the show.
              </p>
            </div>

            <div className="mt-6">
              <VisitorForm
                exhibitionCode={state.data.exhibition.code}
                exhibitionActive={state.data.exhibition.is_active}
                industries={state.data.industries}
                products={state.data.products}
              />
            </div>
          </>
        )}

        <p className="mt-8 text-center text-[11px] leading-relaxed text-ink-500">
          Titan Engineering &amp; Automation Limited
        </p>
      </div>
    </main>
  );
}
