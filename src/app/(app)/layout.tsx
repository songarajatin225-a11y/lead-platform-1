'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ExhibitionRow } from '@/lib/database.types';
import { useSession } from '@/lib/client/session';
import {
  getStoredExhibitionId,
  listExhibitions,
  resolveExhibition,
  storeExhibitionId,
} from '@/lib/client/queries';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { AppShell } from '@/components/shell/AppShell';
import { SyncProvider } from '@/components/offline/SyncProvider';
import { cacheRef, readRef } from '@/lib/offline/store';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <SyncProvider>
        <Shell>{children}</Shell>
      </SyncProvider>
    </AuthGuard>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  const { user } = useSession();
  const [exhibitions, setExhibitions] = useState<ExhibitionRow[]>([]);
  const [selected, setSelected] = useState<ExhibitionRow | null>(null);

  const load = useCallback(async () => {
    try {
      const all = await listExhibitions();
      setExhibitions(all);
      setSelected(resolveExhibition(all, getStoredExhibitionId()));
      void cacheRef('exhibitions', all);
    } catch {
      // Offline, or the network dropped mid-load. Fall back to the copy
      // mirrored on the device so the booth header and the capture form
      // still know which exhibition they belong to.
      const cached = await readRef<ExhibitionRow[]>('exhibitions');
      if (cached?.length) {
        setExhibitions(cached);
        setSelected(resolveExhibition(cached, getStoredExhibitionId()));
      }
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function choose(id: string) {
    storeExhibitionId(id);
    setSelected(resolveExhibition(exhibitions, id));
  }

  if (!user) return null;

  return (
    <AppShell
      user={user}
      exhibitions={exhibitions}
      selectedExhibition={selected}
      onSelectExhibition={choose}
    >
      {children}
    </AppShell>
  );
}
