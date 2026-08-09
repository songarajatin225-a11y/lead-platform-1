'use client';

import { Suspense, useEffect, useState } from 'react';
import { Cpu, Radar, ScanLine, Workflow } from 'lucide-react';
import { TealLockup } from '@/components/brand/TealLogo';
import { CircuitBackdrop } from '@/components/brand/CircuitBackdrop';
import { LoginForm } from '@/components/auth/LoginForm';
import { APP_TAGLINE } from '@/lib/constants';
import { getSupabase } from '@/lib/supabase/client';

const CAPABILITIES = [
  { icon: ScanLine, label: 'Laser Marking' },
  { icon: Cpu, label: 'Semiconductor' },
  { icon: Radar, label: 'Vision Inspection' },
  { icon: Workflow, label: 'Automation' },
];

export default function LoginPage() {
  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-ink-950">
      <CircuitBackdrop className="opacity-70" />
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-80 bg-[radial-gradient(60%_100%_at_50%_0%,rgba(0,194,184,0.12),transparent_70%)]"
        aria-hidden
      />

      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-5 py-10 safe-top safe-bottom">
        <TealLockup stacked />

        <ExhibitionBanner />

        <div className="mt-7 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/90 p-5 backdrop-blur-sm sm:p-6">
          <Suspense fallback={<div className="h-72" />}>
            <LoginForm />
          </Suspense>
        </div>

        <ul className="mt-7 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {CAPABILITIES.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className="flex items-center gap-2 rounded-lg border border-ink-700/70 bg-ink-900/50 px-2.5 py-2"
            >
              <Icon className="size-3.5 shrink-0 text-beam-400" aria-hidden />
              <span className="truncate text-[11px] text-mist-500">{label}</span>
            </li>
          ))}
        </ul>

        <p className="mt-8 text-center text-[11px] leading-relaxed text-ink-500">
          Titan Engineering &amp; Automation Limited
          <br />
          Authorised users only. Activity on this platform is logged.
        </p>
      </div>
    </main>
  );
}

/**
 * The active exhibition, read anonymously.
 *
 * `anon` can select exhibitions — that policy exists for the visitor QR form —
 * so the login screen can name the show before anyone signs in. It falls back
 * to the default rather than blocking the form if the read fails, since being
 * unable to sign in is far worse than a slightly generic banner.
 */
function ExhibitionBanner() {
  const [label, setLabel] = useState('Productronica 2026 · Bengaluru');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await getSupabase()
          .from('exhibitions')
          .select('name, city')
          .eq('is_active', true)
          .order('start_date', { ascending: false })
          .limit(1)
          .maybeSingle();

        if (data?.name) setLabel(data.city ? `${data.name} · ${data.city}` : data.name);
      } catch {
        /* keep the default */
      }
    })();
  }, []);

  return (
    <div className="mt-5 text-center">
      <p className="inline-flex items-center gap-2 rounded-full border border-beam-400/30 bg-beam-400/10 px-3 py-1 text-xs font-medium text-beam-300">
        <span className="size-1.5 rounded-full bg-beam-400" aria-hidden />
        {label}
      </p>
      <p className="mt-4 text-lg font-medium tracking-tight text-mist-100">{APP_TAGLINE}</p>
    </div>
  );
}
