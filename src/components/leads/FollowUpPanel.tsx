'use client';

import { useState, useTransition } from 'react';
import { CalendarPlus, Check } from 'lucide-react';
import { FOLLOW_UP_OUTCOMES, NEXT_ACTIONS } from '@/lib/constants';
import { formatDate, dueLabel, todayISO } from '@/lib/format';
import { createFollowUp, resolveFollowUp } from '@/lib/client/mutations';
import { Badge } from '@/components/ui/display';
import { Button, Select, TextArea, TextInput } from '@/components/ui/form';

interface FollowUpRecord {
  id: string;
  due_date: string;
  action: string;
  notes: string | null;
  status: string;
  outcome_notes: string | null;
  completed_at: string | null;
  users?: { full_name: string } | null;
}

export function FollowUpPanel({
  leadId,
  followUps,
  owners,
  currentUserId,
  editable,
  onChanged,
}: {
  leadId: string;
  followUps: FollowUpRecord[];
  owners: { id: string; full_name: string }[];
  currentUserId: string;
  editable: boolean;
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [dueDate, setDueDate] = useState(todayISO());
  const [action, setAction] = useState<string>(NEXT_ACTIONS[0]);
  const [ownerId, setOwnerId] = useState<string>(currentUserId);
  const [notes, setNotes] = useState('');

  const pendingItems = followUps.filter((f) => f.status === 'pending');
  const history = followUps.filter((f) => f.status !== 'pending');

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await createFollowUp({ leadId, dueDate, action, ownerId, notes });
      if (!result.ok) setError(result.error);
      else {
        setOpen(false);
        setNotes('');
        onChanged();
      }
    });
  }

  function resolve(id: string, status: 'completed' | 'no_response' | 'not_interested') {
    setError(null);
    startTransition(async () => {
      const result = await resolveFollowUp(id, status);
      if (!result.ok) setError(result.error);
      else onChanged();
    });
  }

  return (
    <div className="space-y-4">
      {pendingItems.length === 0 && history.length === 0 && (
        <p className="text-sm text-ink-500">No follow-up scheduled</p>
      )}

      {pendingItems.map((f) => {
        const due = dueLabel(f.due_date);
        return (
          <div key={f.id} className="rounded-lg border border-ink-700 bg-ink-900 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-mist-100">{f.action}</p>
              <Badge tone={due.tone === 'hot' ? 'hot' : due.tone === 'warm' ? 'warm' : 'neutral'}>
                {due.label}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-mist-500">
              {formatDate(f.due_date)}
              {f.users?.full_name ? ` · ${f.users.full_name}` : ''}
            </p>
            {f.notes && <p className="mt-1.5 text-xs text-mist-500">{f.notes}</p>}

            {editable && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Button size="sm" disabled={pending} onClick={() => resolve(f.id, 'completed')}>
                  <Check className="size-3.5" aria-hidden />
                  Completed
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => resolve(f.id, 'no_response')}
                >
                  No Response
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={pending}
                  onClick={() => resolve(f.id, 'not_interested')}
                >
                  Not Interested
                </Button>
              </div>
            )}
          </div>
        );
      })}

      {history.length > 0 && (
        <ul className="space-y-1.5 border-t border-ink-700 pt-3">
          {history.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="min-w-0 truncate text-mist-500">
                {f.action} · {formatDate(f.due_date)}
              </span>
              <span className="shrink-0 text-ink-500">
                {FOLLOW_UP_OUTCOMES.find((o) => o.slug === f.status)?.name ?? f.status}
              </span>
            </li>
          ))}
        </ul>
      )}

      {editable && !open && (
        <Button variant="secondary" className="w-full" onClick={() => setOpen(true)}>
          <CalendarPlus className="size-4" aria-hidden />
          Schedule Follow-up
        </Button>
      )}

      {open && (
        <div className="space-y-3 border-t border-ink-700 pt-4">
          <TextInput
            label="Follow-up Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Select
            label="Action"
            value={action}
            onChange={(e) => setAction(e.target.value)}
            options={NEXT_ACTIONS.map((a) => ({ value: a, label: a }))}
          />
          <Select
            label="Owner"
            value={ownerId}
            onChange={(e) => setOwnerId(e.target.value)}
            options={owners.map((o) => ({ value: o.id, label: o.full_name }))}
          />
          <TextArea
            label="Notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex gap-2">
            <Button onClick={submit} disabled={pending} className="flex-1">
              Save Follow-up
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-xs text-hot-500">
          {error}
        </p>
      )}
    </div>
  );
}
