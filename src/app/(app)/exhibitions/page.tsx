'use client';

import { useAsync } from '@/lib/client/useAsync';
import { listExhibitions } from '@/lib/client/queries';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PageHeader } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { ExhibitionManager } from '@/components/admin/ExhibitionManager';

export default function ExhibitionsPage() {
  return (
    <AuthGuard roles={['admin']}>
      <Exhibitions />
    </AuthGuard>
  );
}

function Exhibitions() {
  const state = useAsync(() => listExhibitions(), []);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Exhibitions"
        subtitle="Every lead belongs to an exhibition, so results stay comparable across shows."
      />
      <Loaded state={state} label="Loading exhibitions">
        {(exhibitions) => (
          <ExhibitionManager exhibitions={exhibitions} onChanged={state.reload} />
        )}
      </Loaded>
    </div>
  );
}
