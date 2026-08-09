'use client';

import { useState, useTransition } from 'react';
import { Loader2, Pencil, X } from 'lucide-react';
import { NEXT_ACTIONS, PROJECT_STAGES, TIMELINES, COUNTRIES } from '@/lib/constants';
import { updateLeadDetails } from '@/lib/client/mutations';
import { Button, Select, TextArea, TextInput } from '@/components/ui/form';

export interface EditableLead {
  id: string;
  full_name: string;
  company_name: string;
  designation: string | null;
  email: string | null;
  mobile: string | null;
  city: string | null;
  country: string | null;
  website: string | null;
  linkedin_url: string | null;
  project_stage: string | null;
  timeline: string | null;
  requirement_description: string | null;
  next_action: string | null;
}

/**
 * Full edit of a captured lead.
 *
 * Deliberately a separate surface from the quick actions above it: status,
 * priority, owner and notes are changed constantly and are one tap away,
 * whereas correcting a mistyped email is rare and benefits from an explicit
 * save.
 */
export function LeadEditDialog({
  lead,
  onChanged,
}: {
  lead: EditableLead;
  onChanged: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    full_name: lead.full_name ?? '',
    company_name: lead.company_name ?? '',
    designation: lead.designation ?? '',
    email: lead.email ?? '',
    mobile: lead.mobile ?? '',
    city: lead.city ?? '',
    country: lead.country ?? '',
    website: lead.website ?? '',
    linkedin_url: lead.linkedin_url ?? '',
    project_stage: lead.project_stage ?? '',
    timeline: lead.timeline ?? '',
    requirement_description: lead.requirement_description ?? '',
    next_action: lead.next_action ?? '',
  });

  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await updateLeadDetails(lead.id, {
        ...form,
        // Empty strings become NULL in the action; sending them as-is would
        // store blank text where the column means "not captured".
        designation: form.designation || null,
        mobile: form.mobile || null,
        city: form.city || null,
        country: form.country || null,
        website: form.website || null,
        linkedin_url: form.linkedin_url || null,
        project_stage: form.project_stage || null,
        timeline: form.timeline || null,
        requirement_description: form.requirement_description || null,
        next_action: form.next_action || null,
      });

      if (!result.ok) setError(result.error);
      else {
        setOpen(false);
        onChanged();
      }
    });
  }

  if (!open) {
    return (
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Pencil className="size-4" aria-hidden />
        Edit Lead
      </Button>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Edit lead"
    >
      <button
        type="button"
        className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm"
        onClick={() => setOpen(false)}
        aria-label="Close"
      />

      <div className="relative z-10 flex max-h-[92dvh] w-full max-w-2xl flex-col rounded-t-2xl border border-ink-700 bg-ink-900 sm:rounded-2xl">
        <header className="flex shrink-0 items-center justify-between border-b border-ink-700 px-4 py-3">
          <h2 className="text-sm font-semibold tracking-wide text-mist-100 uppercase">Edit Lead</h2>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex size-9 items-center justify-center rounded-lg text-mist-500"
          >
            <X className="size-5" aria-hidden />
            <span className="sr-only">Close</span>
          </button>
        </header>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <TextInput
              label="Full Name"
              required
              value={form.full_name}
              onChange={(e) => set('full_name', e.target.value)}
            />
            <TextInput
              label="Company"
              required
              value={form.company_name}
              onChange={(e) => set('company_name', e.target.value)}
            />
            <TextInput
              label="Designation"
              value={form.designation}
              onChange={(e) => set('designation', e.target.value)}
            />
            <TextInput
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => set('email', e.target.value)}
            />
            <TextInput
              label="Mobile"
              type="tel"
              value={form.mobile}
              onChange={(e) => set('mobile', e.target.value)}
            />
            <TextInput label="City" value={form.city} onChange={(e) => set('city', e.target.value)} />
            <Select
              label="Country"
              placeholder="Not set"
              value={form.country}
              onChange={(e) => set('country', e.target.value)}
              options={COUNTRIES.map((c) => ({ value: c, label: c }))}
            />
            <TextInput
              label="Website"
              value={form.website}
              onChange={(e) => set('website', e.target.value)}
            />
            <div className="sm:col-span-2">
              <TextInput
                label="LinkedIn Profile"
                value={form.linkedin_url}
                onChange={(e) => set('linkedin_url', e.target.value)}
              />
            </div>
            <Select
              label="Project Stage"
              placeholder="Not set"
              value={form.project_stage}
              onChange={(e) => set('project_stage', e.target.value)}
              options={PROJECT_STAGES.map((s) => ({ value: s, label: s }))}
            />
            <Select
              label="Timeline"
              placeholder="Not set"
              value={form.timeline}
              onChange={(e) => set('timeline', e.target.value)}
              options={TIMELINES.map((t) => ({ value: t, label: t }))}
            />
            <div className="sm:col-span-2">
              <Select
                label="Next Action"
                placeholder="Not set"
                value={form.next_action}
                onChange={(e) => set('next_action', e.target.value)}
                options={NEXT_ACTIONS.map((a) => ({ value: a, label: a }))}
              />
            </div>
          </div>

          <TextArea
            label="Requirement"
            rows={4}
            value={form.requirement_description}
            onChange={(e) => set('requirement_description', e.target.value)}
          />

          {error && (
            <p role="alert" className="text-sm text-hot-500">
              {error}
            </p>
          )}
        </div>

        <footer className="flex shrink-0 gap-2 border-t border-ink-700 p-3 safe-bottom">
          <Button variant="secondary" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={save} disabled={pending} className="flex-1">
            {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
            Save Changes
          </Button>
        </footer>
      </div>
    </div>
  );
}
