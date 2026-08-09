'use client';

import { useState, useTransition } from 'react';
import { setUserActive, setUserRole } from '@/lib/client/mutations';
import { Badge } from '@/components/ui/display';
import { Button } from '@/components/ui/form';

interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  owner_type: string | null;
  is_active: boolean;
  roles: { key: string; name: string } | null;
}

export function UserManager({
  users,
  roles,
  currentUserId,
  onChanged,
}: {
  users: UserRecord[];
  roles: { id: string; key: string; name: string }[];
  currentUserId: string;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? 'Something went wrong');
      else onChanged();
    });
  }

  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-sm text-hot-500">
          {error}
        </p>
      )}

      <ul className="space-y-2">
        {users.map((u) => {
          const isSelf = u.id === currentUserId;
          return (
            <li
              key={u.id}
              className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-3.5"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-beam-400/15 text-xs font-semibold text-beam-300">
                {u.full_name
                  .split(' ')
                  .map((p) => p[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-medium text-mist-100">{u.full_name}</p>
                  {isSelf && <Badge tone="beam">You</Badge>}
                  {!u.is_active && <Badge tone="hot">Inactive</Badge>}
                </div>
                <p className="truncate text-xs text-mist-500">
                  {u.email}
                  {u.owner_type ? ` · ${u.owner_type}` : ''}
                </p>
              </div>

              <select
                value={u.roles?.key ?? ''}
                disabled={pending || isSelf}
                title={isSelf ? 'You cannot change your own role' : undefined}
                onChange={(e) => run(() => setUserRole(u.id, e.target.value, currentUserId))}
                className="min-h-10 rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-sm text-mist-100 disabled:opacity-60"
              >
                {roles.map((r) => (
                  <option key={r.id} value={r.key}>
                    {r.name}
                  </option>
                ))}
              </select>

              <Button
                size="sm"
                variant={u.is_active ? 'secondary' : 'primary'}
                disabled={pending || isSelf}
                onClick={() => run(() => setUserActive(u.id, !u.is_active, currentUserId))}
              >
                {u.is_active ? 'Deactivate' : 'Activate'}
              </Button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
