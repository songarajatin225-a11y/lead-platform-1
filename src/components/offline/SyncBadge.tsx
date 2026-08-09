'use client';

import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { useSync } from './SyncProvider';

/**
 * Persistent connectivity indicator. Booth staff need to know at a glance
 * whether what they just captured is safe on the server or still only on the
 * phone — so the pending count is always spelled out, never hidden behind an
 * icon state.
 */
export function SyncBadge({ compact = false }: { compact?: boolean }) {
  const { online, pending, syncing, syncNow } = useSync();

  const offline = !online;
  const waiting = pending > 0;

  const tone = offline
    ? 'border-warm-500/40 bg-warm-500/10 text-warm-500'
    : waiting
      ? 'border-beam-400/40 bg-beam-400/10 text-beam-300'
      : 'border-ok-500/30 bg-ok-500/10 text-ok-500';

  const label = offline
    ? waiting
      ? `Offline — ${pending} lead${pending === 1 ? '' : 's'} waiting to sync`
      : 'Offline'
    : waiting
      ? `Syncing ${pending} lead${pending === 1 ? '' : 's'}`
      : 'Online — Synced';

  return (
    <button
      type="button"
      onClick={() => void syncNow()}
      disabled={syncing || offline}
      title={offline ? 'Leads are saved on this device and will sync automatically' : 'Sync now'}
      className={`inline-flex min-h-9 items-center gap-2 rounded-full border px-3 text-xs font-medium transition-colors disabled:opacity-80 ${tone}`}
    >
      {syncing ? (
        <RefreshCw className="size-3.5 animate-spin" aria-hidden />
      ) : offline ? (
        <CloudOff className="size-3.5" aria-hidden />
      ) : (
        <Wifi className="size-3.5" aria-hidden />
      )}
      <span className={compact && !waiting ? 'sr-only sm:not-sr-only' : ''}>{label}</span>
    </button>
  );
}
