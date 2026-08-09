'use client';

import { AlertTriangle, Loader2 } from 'lucide-react';
import type { ReactNode } from 'react';

/** Shared loading and failure states for client-fetched pages. */

export function PageLoading({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-64 items-center justify-center gap-2 text-mist-500" aria-live="polite">
      <Loader2 className="size-5 animate-spin text-beam-400" aria-hidden />
      <span className="text-sm">{label}…</span>
    </div>
  );
}

export function LoadError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  const offline = typeof navigator !== 'undefined' && !navigator.onLine;

  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-3 rounded-[var(--radius-card)] border border-warm-500/40 bg-warm-500/10 p-4"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warm-500" aria-hidden />
        <div>
          <p className="text-sm font-medium text-warm-500">
            {offline ? 'You are offline' : 'Could not load this screen'}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-mist-500">
            {offline
              ? 'This screen needs a connection. Leads you have already captured are safe on this device and will sync automatically.'
              : message}
          </p>
        </div>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-9 rounded-lg border border-ink-600 bg-ink-850 px-3 text-xs font-medium text-mist-100"
        >
          Try again
        </button>
      )}
    </div>
  );
}

/** Renders children only once data has arrived, with consistent states. */
export function Loaded<T>({
  state,
  label,
  children,
}: {
  state: { data: T | null; loading: boolean; error: string | null; reload: () => void };
  label?: string;
  children: (data: T) => ReactNode;
}) {
  if (state.loading && state.data === null) return <PageLoading label={label} />;
  if (state.error && state.data === null) {
    return <LoadError message={state.error} onRetry={state.reload} />;
  }
  if (state.data === null) return null;
  return <>{children(state.data)}</>;
}
