'use client';

import { Info } from 'lucide-react';
import { useSession } from '@/lib/client/session';
import { useAsync } from '@/lib/client/useAsync';
import { getRoles, getUsersWithRoles } from '@/lib/client/queries';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PageHeader, SectionCard } from '@/components/ui/display';
import { Loaded } from '@/components/ui/states';
import { UserManager } from '@/components/admin/UserManager';

export default function UsersPage() {
  return (
    <AuthGuard roles={['admin']}>
      <Users />
    </AuthGuard>
  );
}

function Users() {
  const { user } = useSession();
  const state = useAsync(async () => {
    const [users, roles] = await Promise.all([getUsersWithRoles(), getRoles()]);
    return { users, roles };
  }, []);

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader title="Users" subtitle="Roles decide what each account can reach." />

      <div className="mb-4">
        <SectionCard title="Adding a user">
          <div className="flex items-start gap-3">
            <Info className="mt-0.5 size-4 shrink-0 text-beam-400" aria-hidden />
            <div className="space-y-2 text-sm leading-relaxed text-mist-300">
              <p>
                Accounts are created in Supabase Auth, not here — this platform never handles raw
                passwords. In the Supabase dashboard go to{' '}
                <span className="text-mist-100">Authentication → Users → Add User</span>, then add
                the matching profile row:
              </p>
              <pre className="overflow-x-auto rounded-lg border border-ink-700 bg-ink-900 p-3 font-mono text-[11px] text-mist-300">
{`insert into public.users (id, email, full_name, role_id, owner_type)
select
  '<auth-user-uuid>', 'person@titanengineering.com', 'Full Name',
  (select id from roles where key = 'sales'),
  'Salesperson';`}
              </pre>
              <p className="text-xs text-mist-500">
                Full instructions are in the README under &ldquo;User creation&rdquo;.
              </p>
            </div>
          </div>
        </SectionCard>
      </div>

      <Loaded state={state} label="Loading users">
        {({ users, roles }) => (
          <UserManager
            users={users as never[]}
            roles={roles}
            currentUserId={user?.id ?? ''}
            onChanged={state.reload}
          />
        )}
      </Loaded>
    </div>
  );
}
