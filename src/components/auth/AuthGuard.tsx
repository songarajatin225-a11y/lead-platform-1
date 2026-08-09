'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useSession } from '@/lib/client/session';
import type { RoleKey } from '@/lib/database.types';

/**
 * Client-side replacement for the auth middleware, which a static export
 * cannot run.
 *
 * This controls *which screen renders*, not what data is reachable. Row Level
 * Security is what actually protects the data, and it is enforced in Postgres
 * on every request regardless of what this component decides. Bypassing this
 * guard shows an empty page, not someone else's leads.
 */
export function AuthGuard({
  children,
  roles,
}: {
  children: ReactNode;
  /** When set, the signed-in user must hold one of these roles. */
  roles?: RoleKey[];
}) {
  const { user, loading } = useSession();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // Waiting on the first resolution — redirecting here would bounce a
    // signed-in user to the login screen on every hard refresh.
    if (loading) return;

    if (!user) {
      const next = encodeURIComponent(pathname ?? '/dashboard');
      router.replace(`/login/?next=${next}`);
      return;
    }

    if (roles && !roles.includes(user.role)) {
      router.replace('/dashboard/?denied=1');
    }
  }, [user, loading, roles, router, pathname]);

  if (loading || !user || (roles && !roles.includes(user.role))) {
    return (
      <div className="flex min-h-dvh items-center justify-center" aria-live="polite">
        <Loader2 className="size-6 animate-spin text-beam-400" aria-hidden />
        <span className="sr-only">Checking your session…</span>
      </div>
    );
  }

  return <>{children}</>;
}
