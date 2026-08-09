'use client';

import { useState, useTransition } from 'react';
import { CheckCircle2, Plus, QrCode } from 'lucide-react';
import Link from 'next/link';
import type { ExhibitionRow } from '@/lib/database.types';
import { formatDate } from '@/lib/format';
import { createExhibition, setActiveExhibition } from '@/lib/client/mutations';
import { Badge } from '@/components/ui/display';
import { Button, TextInput } from '@/components/ui/form';

export function ExhibitionManager({
  exhibitions,
  onChanged,
}: {
  exhibitions: ExhibitionRow[];
  onChanged: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    city: '',
    venue: '',
    start_date: '',
    end_date: '',
  });

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await createExhibition(form);
      if (!result.ok) setError(result.error);
      else {
        setForm({ name: '', code: '', city: '', venue: '', start_date: '', end_date: '' });
        setOpen(false);
        onChanged();
      }
    });
  }

  function activate(id: string) {
    setError(null);
    startTransition(async () => {
      const result = await setActiveExhibition(id);
      if (!result.ok) setError(result.error);
      else onChanged();
    });
  }

  return (
    <div className="space-y-4">
      {!open && (
        <Button onClick={() => setOpen(true)}>
          <Plus className="size-4" aria-hidden />
          New Exhibition
        </Button>
      )}

      {open && (
        <div className="space-y-3 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              label="Exhibition Name"
              required
              placeholder="Productronica 2027"
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
            />
            <TextInput
              label="Code"
              required
              hint="Used in lead IDs"
              placeholder="PROD27"
              value={form.code}
              onChange={(e) => set('code', e.target.value.toUpperCase())}
            />
            <TextInput label="City" value={form.city} onChange={(e) => set('city', e.target.value)} />
            <TextInput
              label="Venue"
              value={form.venue}
              onChange={(e) => set('venue', e.target.value)}
            />
            <TextInput
              label="Start Date"
              type="date"
              value={form.start_date}
              onChange={(e) => set('start_date', e.target.value)}
            />
            <TextInput
              label="End Date"
              type="date"
              value={form.end_date}
              onChange={(e) => set('end_date', e.target.value)}
            />
          </div>

          <p className="text-xs text-mist-500">
            Leads will be numbered{' '}
            <span className="font-mono text-beam-300">
              TEAL-{form.code || 'CODE'}-00001
            </span>
            . The code cannot be changed once leads exist.
          </p>

          <div className="flex gap-2">
            <Button onClick={submit} disabled={pending}>
              Create Exhibition
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              Cancel
            </Button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="text-sm text-hot-500">
          {error}
        </p>
      )}

      <ul className="space-y-2">
        {exhibitions.map((ex) => (
          <li
            key={ex.id}
            className="rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80 p-4"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-mist-100">{ex.name}</h3>
                  {ex.is_active && <Badge tone="ok">Active</Badge>}
                </div>
                <p className="mt-1 text-xs text-mist-500">
                  <span className="font-mono tracking-wider text-beam-300">{ex.code}</span>
                  {ex.city ? ` · ${ex.city}` : ''}
                  {ex.venue ? ` · ${ex.venue}` : ''}
                </p>
                <p className="mt-0.5 text-xs text-mist-500">
                  {ex.start_date ? formatDate(ex.start_date) : 'No start date'} —{' '}
                  {ex.end_date ? formatDate(ex.end_date) : 'No end date'} ·{' '}
                  {ex.lead_seq.toLocaleString('en-IN')} leads numbered
                </p>
              </div>

              <div className="flex shrink-0 gap-2">
                <Link
                  href={`/qr/?code=${ex.code}`}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-ink-600 bg-ink-800 px-3 text-xs font-medium text-mist-100"
                >
                  <QrCode className="size-3.5" aria-hidden />
                  QR
                </Link>
                {!ex.is_active && (
                  <Button size="sm" variant="secondary" disabled={pending} onClick={() => activate(ex.id)}>
                    <CheckCircle2 className="size-3.5" aria-hidden />
                    Set Active
                  </Button>
                )}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
