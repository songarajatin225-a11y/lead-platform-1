'use client';

import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, Send } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { CONSENT_TEXT, REQUIREMENT_TYPES } from '@/lib/constants';
import { Button, Checkbox, MultiChipGroup, Select, TextArea, TextInput } from '@/components/ui/form';

export function VisitorForm({
  exhibitionCode,
  exhibitionActive,
  industries,
  products,
}: {
  exhibitionCode: string;
  exhibitionActive: boolean;
  industries: { id: string; name: string }[];
  products: { id: string; name: string; category: string }[];
}) {
  const [values, setValues] = useState({
    full_name: '',
    company_name: '',
    designation: '',
    email: '',
    mobile: '',
    city: '',
    industry_id: '',
    requirement_description: '',
  });
  const [requirementTypes, setRequirementTypes] = useState<string[]>([]);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [consent, setConsent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [leadCode, setLeadCode] = useState<string | null>(null);

  const set = (k: keyof typeof values, v: string) => setValues((s) => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (values.full_name.trim().length < 2 || values.company_name.trim().length < 2) {
      setError('Please enter your name and company.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(values.email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!consent) {
      setError('Please accept the consent statement so we can contact you.');
      return;
    }

    setBusy(true);
    try {
      const supabase = getSupabase();

      // The RPC is the only write path available to an anonymous visitor. It
      // forces source, status, score and ownership server-side, so nothing
      // sent from this form can influence how the lead is triaged.
      const { data, error: rpcError } = await supabase.rpc('submit_visitor_lead', {
        p_exhibition_code: exhibitionCode,
        p_payload: {
          ...values,
          industry_id: values.industry_id || null,
          requirement_types: requirementTypes,
          product_ids: productIds,
          consent: true,
        },
      });

      if (rpcError) throw new Error(rpcError.message);
      setLeadCode(typeof data === 'string' ? data : 'received');
    } catch (err) {
      setError(
        err instanceof Error
          ? `Could not submit your enquiry: ${err.message}`
          : 'Could not submit your enquiry. Please try again, or speak to a member of our team.',
      );
    } finally {
      setBusy(false);
    }
  }

  if (leadCode) {
    return (
      <div className="rounded-[var(--radius-card)] border border-ok-500/30 bg-ok-500/8 p-6 text-center">
        <CheckCircle2 className="mx-auto size-12 text-ok-500" aria-hidden />
        <h2 className="mt-3 text-lg font-semibold text-mist-100">Thank you</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-mist-300">
          Your enquiry has reached the TEAL team. Someone from our applications group will be in
          touch shortly.
        </p>
        {leadCode !== 'received' && (
          <p className="mt-3 font-mono text-xs tracking-wider text-beam-300">{leadCode}</p>
        )}
      </div>
    );
  }

  if (!exhibitionActive) {
    return (
      <div className="rounded-[var(--radius-card)] border border-warm-500/40 bg-warm-500/10 p-5 text-center">
        <p className="text-sm text-warm-500">This exhibition has closed.</p>
        <p className="mt-1 text-xs text-mist-500">
          Please contact TEAL directly and we will be glad to help.
        </p>
      </div>
    );
  }

  const laser = products.filter((p) => p.category === 'LASER').map((p) => ({ value: p.id, label: p.name }));
  const automation = products
    .filter((p) => p.category === 'AUTOMATION')
    .map((p) => ({ value: p.id, label: p.name }));

  return (
    <form
      onSubmit={submit}
      className="space-y-4 rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/90 p-5"
    >
      <TextInput
        label="Full Name"
        required
        autoComplete="name"
        value={values.full_name}
        onChange={(e) => set('full_name', e.target.value)}
      />
      <TextInput
        label="Company"
        required
        autoComplete="organization"
        value={values.company_name}
        onChange={(e) => set('company_name', e.target.value)}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput
          label="Designation"
          autoComplete="organization-title"
          value={values.designation}
          onChange={(e) => set('designation', e.target.value)}
        />
        <TextInput
          label="City"
          value={values.city}
          onChange={(e) => set('city', e.target.value)}
        />
        <TextInput
          label="Business Email"
          type="email"
          required
          autoComplete="email"
          value={values.email}
          onChange={(e) => set('email', e.target.value)}
        />
        <TextInput
          label="Mobile"
          type="tel"
          autoComplete="tel"
          value={values.mobile}
          onChange={(e) => set('mobile', e.target.value)}
        />
      </div>

      <Select
        label="Industry"
        placeholder="Select your industry"
        value={values.industry_id}
        onChange={(e) => set('industry_id', e.target.value)}
        options={industries.map((i) => ({ value: i.id, label: i.name }))}
      />

      <MultiChipGroup
        label="What are you looking for?"
        options={REQUIREMENT_TYPES.map((r) => ({ value: r, label: r }))}
        values={requirementTypes}
        onChange={setRequirementTypes}
        columns={2}
      />

      <div>
        <p className="mb-2 text-[11px] font-semibold tracking-widest text-beam-400 uppercase">
          Laser
        </p>
        <MultiChipGroup options={laser} values={productIds} onChange={setProductIds} />
        <p className="mt-4 mb-2 text-[11px] font-semibold tracking-widest text-beam-400 uppercase">
          Automation
        </p>
        <MultiChipGroup options={automation} values={productIds} onChange={setProductIds} />
      </div>

      <TextArea
        label="Tell us about your application"
        rows={4}
        value={values.requirement_description}
        onChange={(e) => set('requirement_description', e.target.value)}
        placeholder="Material, process, volumes, timelines — whatever helps us prepare."
      />

      <Checkbox checked={consent} onChange={setConsent}>
        {CONSENT_TEXT}
      </Checkbox>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-hot-500/40 bg-hot-500/10 p-3 text-sm text-hot-500"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{error}</span>
        </div>
      )}

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Sending…
          </>
        ) : (
          <>
            <Send className="size-4" aria-hidden />
            Submit Enquiry
          </>
        )}
      </Button>
    </form>
  );
}
