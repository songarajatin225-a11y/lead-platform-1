'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { queueCount } from '@/lib/offline/store';
import { isReallyOnline, syncQueue } from '@/lib/offline/sync';

interface SyncState {
  online: boolean;
  pending: number;
  syncing: boolean;
  lastSyncedAt: Date | null;
  lastError: string | null;
  syncNow: () => Promise<void>;
  refreshPending: () => Promise<void>;
}

const SyncContext = createContext<SyncState | null>(null);

/** Background reconciliation cadence while the app is open and online. */
const POLL_MS = 30_000;

export function SyncProvider({ children }: { children: ReactNode }) {
  const [online, setOnline] = useState(true);
  const [pending, setPending] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  // Guards the interval callback against overlapping runs without making the
  // effect depend on `syncing`, which would tear down the timer every tick.
  const busy = useRef(false);

  const refreshPending = useCallback(async () => {
    setPending(await queueCount());
  }, []);

  const syncNow = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setSyncing(true);
    try {
      const reachable = await isReallyOnline();
      setOnline(reachable);
      if (!reachable) return;

      const result = await syncQueue();
      if (result.synced > 0) setLastSyncedAt(new Date());
      setLastError(result.errors[0] ?? null);
    } catch (err) {
      setLastError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      await refreshPending();
      busy.current = false;
      setSyncing(false);
    }
  }, [refreshPending]);

  useEffect(() => {
    let cancelled = false;

    const evaluate = async () => {
      const reachable = await isReallyOnline();
      if (cancelled) return;
      setOnline(reachable);
      if (reachable) await syncNow();
      else await refreshPending();
    };

    void evaluate();

    const handleOnline = () => void evaluate();
    const handleOffline = () => {
      setOnline(false);
      void refreshPending();
    };
    // Booth staff lock the phone between visitors; waking up is the most
    // common moment for connectivity to have changed underneath us.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void evaluate();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    document.addEventListener('visibilitychange', handleVisibility);
    const timer = setInterval(() => void evaluate(), POLL_MS);

    return () => {
      cancelled = true;
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(timer);
    };
  }, [syncNow, refreshPending]);

  const value = useMemo<SyncState>(
    () => ({ online, pending, syncing, lastSyncedAt, lastError, syncNow, refreshPending }),
    [online, pending, syncing, lastSyncedAt, lastError, syncNow, refreshPending],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSync(): SyncState {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used inside <SyncProvider>');
  return ctx;
}
