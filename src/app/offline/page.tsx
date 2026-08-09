import type { Metadata } from 'next';
import Link from 'next/link';
import { CloudOff } from 'lucide-react';
import { TealLockup } from '@/components/brand/TealLogo';

export const metadata: Metadata = { title: 'Offline' };

/**
 * Shown by the service worker when a navigation fails with no cached copy.
 *
 * The message matters: booth staff need to know their captured leads are safe
 * on the device, not lost, or they will re-enter them and create duplicates.
 */
export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-ink-950 px-6 text-center">
      <TealLockup stacked showSubtitle={false} />

      <CloudOff className="mt-8 size-10 text-warm-500" aria-hidden />
      <h1 className="mt-4 text-lg font-semibold text-mist-100">You&apos;re offline</h1>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-mist-500">
        This screen needs a connection. Anything you have already captured is stored safely on this
        device and will sync automatically as soon as the network returns — there is no need to
        enter it again.
      </p>

      <Link
        href="/leads/new/"
        className="mt-6 inline-flex min-h-12 items-center justify-center rounded-lg bg-beam-500 px-5 text-sm font-semibold text-ink-950"
      >
        Capture a lead offline
      </Link>

      <p className="mt-4 text-xs text-ink-500">Lead capture works without a connection.</p>
    </main>
  );
}
