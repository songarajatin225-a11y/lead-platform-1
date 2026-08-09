'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { getSupabase } from '@/lib/supabase/client';
import type { RoleKey } from '@/lib/database.types';

/**
 * Client-side session, replacing the server-side `getSessionUser()` used
 * before the static export.
 *
 * The role resolved here drives *navigation and affordances only*. It is not
 * the security boundary — Row Level Security in Postgres decides what any
 * request may actually read or write, and it does so identically whether the
 * query originates on a server or in this browser. Someone editing `role` in
 * devtools gets a different menu, not different data.
 */

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleKey;
  ownerType: string | null;
  qrToken: string | null;
}

interface SessionState {
  user: SessionUser | null;
  /** True until the first resolution completes — distinguishes "signed out"
   *  from "we don't know yet", which is what prevents a redirect flash. */
  loading: boolean;
  error: string | null;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
}

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const resolve = useCallback(async () => {
    try {
      const supabase = getSupabase();

      const {
        data: { user: authUser },
      } = await supabase.auth.getUser();

      if (!authUser) {
        setUser(null);
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from('users')
        .select('id, email, full_name, owner_type, qr_token, is_active, roles!inner(key)')
        .eq('id', authUser.id)
        .maybeSingle();

      if (profileError) {
        setError(profileError.message);
        setUser(null);
        return;
      }

      // An auth user with no profile row cannot be assigned a role, and
      // guessing one would be worse than refusing. Surface it plainly —
      // this is the single most common first-run setup mistake.
      if (!profile) {
        setError(
          'This account has no profile record, so no role could be resolved. An administrator needs to add a row to public.users for it.',
        );
        setUser(null);
        return;
      }

      if (!profile.is_active) {
        setError('This account has been deactivated.');
        setUser(null);
        return;
      }

      const role = (profile as unknown as { roles: { key: RoleKey } }).roles?.key ?? 'sales';

      setError(null);
      setUser({
        id: profile.id,
        email: profile.email,
        fullName: profile.full_name,
        role,
        ownerType: profile.owner_type,
        qrToken: profile.qr_token,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not verify the session.');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void resolve();

    // Keeps every open tab in step on sign-in, sign-out and token refresh.
    const supabase = getSupabase();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setUser(null);
        setLoading(false);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        void resolve();
      }
    });

    return () => subscription.unsubscribe();
  }, [resolve]);

  const signOut = useCallback(async () => {
    await getSupabase().auth.signOut();
    setUser(null);
  }, []);

  const value = useMemo<SessionState>(
    () => ({ user, loading, error, signOut, refresh: resolve }),
    [user, loading, error, signOut, resolve],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used inside <SessionProvider>');
  return ctx;
}

/* Role predicates — same rules the server helpers applied, and the same
   rules the RLS policies enforce independently. */

export function canEditLeads(role: RoleKey) {
  return role === 'admin' || role === 'sales';
}

export function canManageUsers(role: RoleKey) {
  return role === 'admin';
}

export function canAssignLeads(role: RoleKey) {
  return role === 'admin';
}

export function canExport(role: RoleKey) {
  return role === 'admin' || role === 'management';
}

export function isReadOnly(role: RoleKey) {
  return role === 'management';
}
