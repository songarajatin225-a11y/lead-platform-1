'use client';

import { useState, useTransition } from 'react';
import { Loader2, MessageSquarePlus } from 'lucide-react';
import { LEAD_STATUSES, PRIORITIES } from '@/lib/constants';
import type { Priority } from '@/lib/database.types';
import { addLeadNote, assignLead, updateLeadPriority, updateLeadStatus } from '@/lib/client/mutations';
import { Button, TextArea } from '@/components/ui/form';
import { PRIORITY_META } from '@/lib/constants';

export function LeadActions({
  leadId,
  status,
  priority,
  ownerId,
  owners,
  canAssign,
  onChanged,
}: {
  leadId: string;
  status: string;
  priority: Priority;
  ownerId: string | null;
  owners: { id: string; full_name: string; owner_type: string | null }[];
  canAssign: boolean;
  /** Re-runs the page's fetch after a successful write. With no server there
   *  is no router.refresh() to fall back on. */
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [noteOpen, setNoteOpen] = useState(false);
  const [note, setNote] = useState('');

  function run(fn: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await fn();
      if (!result.ok) setError(result.error ?? 'Something went wrong');
      else onChanged();
    });
  }

  return (
    <div className="rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="block">
          <span className="mb-1.5 block text-[11px] tracking-wide text-mist-500 uppercase">
            Status
          </span>
          <select
            value={status}
            disabled={pending}
            onChange={(e) => run(() => updateLeadStatus(leadId, e.target.value))}
            className="min-h-11 w-full rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-sm text-mist-100 focus:border-beam-400 focus:outline-none"
          >
            {LEAD_STATUSES.map((s) => (
              <option key={s.slug} value={s.slug}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <div>
          <span className="mb-1.5 block text-[11px] tracking-wide text-mist-500 uppercase">
            Priority
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {PRIORITIES.map((p) => {
              const active = p === priority;
              const meta = PRIORITY_META[p];
              return (
                <button
                  key={p}
                  type="button"
                  disabled={pending}
                  onClick={() => run(() => updateLeadPriority(leadId, p))}
                  className={`min-h-11 rounded-lg border text-xs font-bold transition-colors ${
                    active
                      ? `${meta.border} ${meta.bg} ${meta.text}`
                      : 'border-ink-600 bg-ink-900 text-mist-500'
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-[11px] tracking-wide text-mist-500 uppercase">
            Owner
          </span>
          <select
            value={ownerId ?? ''}
            disabled={pending || !canAssign}
            title={canAssign ? undefined : 'Only administrators can reassign leads'}
            onChange={(e) => run(() => assignLead(leadId, e.target.value || null))}
            className="min-h-11 w-full rounded-lg border border-ink-600 bg-ink-900 px-2.5 text-sm text-mist-100 disabled:opacity-60 focus:border-beam-400 focus:outline-none"
          >
            <option value="">Unassigned</option>
            {owners.map((o) => (
              <option key={o.id} value={o.id}>
                {o.owner_type ? `${o.full_name} · ${o.owner_type}` : o.full_name}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-end">
          <Button
            variant="secondary"
            className="w-full"
            disabled={pending}
            onClick={() => setNoteOpen((v) => !v)}
          >
            <MessageSquarePlus className="size-4" aria-hidden />
            Add Note
          </Button>
        </div>
      </div>

      {noteOpen && (
        <div className="mt-4 space-y-2 border-t border-ink-700 pt-4">
          <TextArea
            label="New Note"
            rows={3}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What changed since the last contact?"
          />
          <div className="flex gap-2">
            <Button
              disabled={pending || note.trim().length === 0}
              onClick={() =>
                run(async () => {
                  const result = await addLeadNote(leadId, note);
                  if (result.ok) {
                    setNote('');
                    setNoteOpen(false);
                  }
                  return result;
                })
              }
            >
              {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Save Note
            </Button>
            <Button variant="ghost" onClick={() => setNoteOpen(false)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 text-xs text-hot-500">
          {error}
        </p>
      )}
    </div>
  );
}
