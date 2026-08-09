'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  Loader2,
  ScanLine,
  Save,
} from 'lucide-react';
import type { ExhibitionRow, IndustryRow, LeadScoreRuleRow, ProductRow } from '@/lib/database.types';
import {
  COMPANY_SIZES,
  COMPANY_TYPES,
  CONSENT_TEXT,
  COUNTRIES,
  LEAD_SOURCES,
  NEXT_ACTIONS,
  PROJECT_STAGES,
  REQUIREMENT_TYPES,
  TIMELINES,
} from '@/lib/constants';
import { EMPTY_DRAFT, draftToInsert, validateDraft, type DraftErrors, type LeadDraft } from '@/lib/leadDraft';
import { scoreLead } from '@/lib/scoring';
import { cacheRef, enqueueLead } from '@/lib/offline/store';
import { useSync } from '@/components/offline/SyncProvider';
import { Button, ChipGroup, Checkbox, MultiChipGroup, PriorityPicker, Select, TextArea, TextInput } from '@/components/ui/form';
import { ScoreDial } from '@/components/ui/display';
import { BusinessCardScanner } from './BusinessCardScanner';

const DRAFT_KEY = 'teal.lead_draft';

const STEPS = ['Contact', 'Company', 'Requirement', 'Qualify', 'Save'] as const;

interface Props {
  exhibition: ExhibitionRow;
  industries: IndustryRow[];
  products: ProductRow[];
  owners: { id: string; full_name: string; owner_type: string | null }[];
  scoringRules: LeadScoreRuleRow[];
  currentUserId: string;
  canAssign: boolean;
}

export function LeadCaptureForm({
  exhibition,
  industries,
  products,
  owners,
  scoringRules,
  currentUserId,
  canAssign,
}: Props) {
  const router = useRouter();
  const { online, refreshPending, syncNow } = useSync();

  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<LeadDraft>(() => ({
    ...EMPTY_DRAFT,
    owner_id: currentUserId,
  }));
  const [errors, setErrors] = useState<DraftErrors>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [showProjectDetails, setShowProjectDetails] = useState(false);
  const [priorityTouched, setPriorityTouched] = useState(false);

  const topRef = useRef<HTMLDivElement>(null);

  /* ------------------------- draft persistence ------------------------- */

  // Restore an interrupted capture. Booth staff get pulled away mid-form
  // constantly; losing a half-entered lead is losing the lead.
  useEffect(() => {
    try {
      const stored = window.sessionStorage.getItem(DRAFT_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as LeadDraft;
        setDraft((d) => ({ ...d, ...parsed }));
      }
    } catch {
      /* corrupt draft — start clean */
    }
  }, []);

  useEffect(() => {
    // sessionStorage, not localStorage: a draft should not outlive the tab
    // and reappear days later attached to the wrong visitor.
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      /* quota or private mode — auto-save is best-effort */
    }
  }, [draft]);

  // Mirror reference data for offline use on the next capture.
  useEffect(() => {
    void cacheRef('industries', industries);
    void cacheRef('products', products);
    void cacheRef('owners', owners);
    void cacheRef('scoringRules', scoringRules);
    void cacheRef('exhibition', exhibition);
  }, [industries, products, owners, scoringRules, exhibition]);

  const set = useCallback(<K extends keyof LeadDraft>(key: K, value: LeadDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: undefined } : e));
  }, []);

  /* ----------------------------- scoring ------------------------------ */

  const scoring = useMemo(
    () =>
      scoreLead(
        {
          project_name: draft.project_name,
          application: draft.application,
          requirement_description: draft.requirement_description,
          requirement_types: draft.requirement_types,
          project_stage: draft.project_stage,
          timeline: draft.timeline,
          is_decision_maker: draft.is_decision_maker,
          expected_project_value: Number(draft.expected_project_value.replace(/[^0-9.]/g, '')) || null,
        },
        scoringRules,
      ),
    [draft, scoringRules],
  );

  // The recommendation keeps tracking the form until the salesperson makes an
  // explicit choice; after that it stays out of the way.
  const effectivePriority = priorityTouched ? draft.priority : scoring.priority;

  const productOptions = useMemo(
    () => ({
      laser: products.filter((p) => p.category === 'LASER').map((p) => ({ value: p.id, label: p.name })),
      automation: products
        .filter((p) => p.category === 'AUTOMATION')
        .map((p) => ({ value: p.id, label: p.name })),
    }),
    [products],
  );

  /* ------------------------------ saving ------------------------------ */

  async function handleSave() {
    const validation = validateDraft(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      // Every required field lives on step 0 except consent, which is on the
      // last step — send the user to whichever one is actually blocking.
      setStep(validation.consent && Object.keys(validation).length === 1 ? 4 : 0);
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    setSaving(true);
    setSaveError(null);

    try {
      const clientUuid = crypto.randomUUID();

      const payload = draftToInsert(draft, {
        clientUuid,
        exhibitionId: exhibition.id,
        userId: currentUserId,
        score: scoring.score,
        scoreBreakdown: scoring.contributions,
        priorityAuto: scoring.priority,
      });

      // Queue first, always. The lead is durably on the device before any
      // network call is attempted, so a dropped connection cannot lose it.
      await enqueueLead({
        client_uuid: clientUuid,
        payload,
        product_ids: draft.product_ids,
        queued_at: new Date().toISOString(),
        attempts: 0,
        last_error: null,
      });

      window.sessionStorage.removeItem(DRAFT_KEY);
      await refreshPending();

      // Hand the confirmation screen what it needs to render immediately —
      // offline there is no server round-trip to read a lead_code back from.
      window.sessionStorage.setItem(
        'teal.last_capture',
        JSON.stringify({
          client_uuid: clientUuid,
          full_name: payload.full_name,
          company_name: payload.company_name,
          score: scoring.score,
          priority: payload.priority,
          owner: owners.find((o) => o.id === draft.owner_id)?.full_name ?? 'Unassigned',
          next_action: payload.next_action,
        }),
      );

      if (online) void syncNow();

      router.push('/leads/captured/');
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'Could not save the lead on this device. Check storage permissions and try again.',
      );
      setSaving(false);
    }
  }

  /* ------------------------------ render ------------------------------ */

  const isLast = step === STEPS.length - 1;

  return (
    <div ref={topRef} className="pb-24">
      <StepBar step={step} onSelect={setStep} />

      <div className="mt-5 space-y-5">
        {step === 0 && (
          <Section title="Contact Details">
            <div className="mb-4">
              <button
                type="button"
                onClick={() => setScannerOpen(true)}
                className="flex min-h-13 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-beam-400/40 bg-beam-400/5 text-sm font-semibold text-beam-300"
              >
                <ScanLine className="size-5" aria-hidden />
                Scan Business Card
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <TextInput
                  label="Full Name"
                  required
                  autoCapitalize="words"
                  autoComplete="name"
                  value={draft.full_name}
                  onChange={(e) => set('full_name', e.target.value)}
                  error={errors.full_name}
                />
              </div>
              <div className="sm:col-span-2">
                <TextInput
                  label="Company Name"
                  required
                  autoCapitalize="words"
                  value={draft.company_name}
                  onChange={(e) => set('company_name', e.target.value)}
                  error={errors.company_name}
                />
              </div>
              <TextInput
                label="Designation"
                value={draft.designation}
                onChange={(e) => set('designation', e.target.value)}
              />
              <TextInput
                label="Business Email"
                required
                type="email"
                inputMode="email"
                autoCapitalize="off"
                value={draft.email}
                onChange={(e) => set('email', e.target.value)}
                error={errors.email}
              />
              <TextInput
                label="Mobile Number"
                type="tel"
                inputMode="tel"
                value={draft.mobile}
                onChange={(e) => set('mobile', e.target.value)}
              />
              <Select
                label="Country"
                value={draft.country}
                onChange={(e) => set('country', e.target.value)}
                options={COUNTRIES.map((c) => ({ value: c, label: c }))}
              />
              <TextInput label="City" value={draft.city} onChange={(e) => set('city', e.target.value)} />
              <TextInput
                label="Website"
                inputMode="url"
                autoCapitalize="off"
                value={draft.website}
                onChange={(e) => set('website', e.target.value)}
              />
              <div className="sm:col-span-2">
                <TextInput
                  label="LinkedIn Profile"
                  inputMode="url"
                  autoCapitalize="off"
                  value={draft.linkedin_url}
                  onChange={(e) => set('linkedin_url', e.target.value)}
                />
              </div>
            </div>

            <div className="mt-4">
              <Checkbox
                checked={draft.is_decision_maker}
                onChange={(v) => set('is_decision_maker', v)}
              >
                This contact is a decision maker for the purchase
              </Checkbox>
            </div>
          </Section>
        )}

        {step === 1 && (
          <>
            <Section title="Company Information">
              <div className="space-y-4">
                <ChipGroup
                  label="Industry"
                  options={industries.map((i) => i.name)}
                  value={industries.find((i) => i.id === draft.industry_id)?.name ?? null}
                  onChange={(name) =>
                    set('industry_id', name ? (industries.find((i) => i.name === name)?.id ?? null) : null)
                  }
                  columns={2}
                />
                <ChipGroup
                  label="Company Type"
                  options={COMPANY_TYPES}
                  value={draft.company_type as (typeof COMPANY_TYPES)[number] | null}
                  onChange={(v) => set('company_type', v)}
                  columns={2}
                />
                <ChipGroup
                  label="Company Size"
                  options={COMPANY_SIZES}
                  value={draft.company_size as (typeof COMPANY_SIZES)[number] | null}
                  onChange={(v) => set('company_size', v)}
                  columns={2}
                />
              </div>
            </Section>

            <Section
              title="Product Interest"
              description={`${draft.product_ids.length} selected`}
            >
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-widest text-beam-400 uppercase">
                    Laser
                  </p>
                  <MultiChipGroup
                    options={productOptions.laser}
                    values={draft.product_ids}
                    onChange={(v) => set('product_ids', v)}
                  />
                </div>
                <div>
                  <p className="mb-2 text-[11px] font-semibold tracking-widest text-beam-400 uppercase">
                    Automation
                  </p>
                  <MultiChipGroup
                    options={productOptions.automation}
                    values={draft.product_ids}
                    onChange={(v) => set('product_ids', v)}
                  />
                </div>
              </div>
            </Section>
          </>
        )}

        {step === 2 && (
          <>
            <Section title="Application Requirement" description="What is the customer's requirement?">
              <div className="space-y-4">
                <MultiChipGroup
                  options={REQUIREMENT_TYPES.map((r) => ({ value: r, label: r }))}
                  values={draft.requirement_types}
                  onChange={(v) => set('requirement_types', v)}
                  columns={2}
                />
                <TextArea
                  label="Describe the application / requirement"
                  rows={4}
                  value={draft.requirement_description}
                  onChange={(e) => set('requirement_description', e.target.value)}
                  placeholder="e.g. CO₂ marking on FR4 PCBs, 2D code, 8 panels/min"
                />
              </div>
            </Section>

            <Section title="Project Information">
              <div className="grid gap-3 sm:grid-cols-2">
                <TextInput
                  label="Project Name"
                  value={draft.project_name}
                  onChange={(e) => set('project_name', e.target.value)}
                />
                <TextInput
                  label="Application"
                  value={draft.application}
                  onChange={(e) => set('application', e.target.value)}
                />
              </div>

              {/* Progressive disclosure: eight more project fields exist, but
                  they are irrelevant to most booth conversations. */}
              <button
                type="button"
                onClick={() => setShowProjectDetails((v) => !v)}
                aria-expanded={showProjectDetails}
                className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-ink-700 text-sm font-medium text-mist-500"
              >
                <ChevronDown
                  className={`size-4 transition-transform ${showProjectDetails ? 'rotate-180' : ''}`}
                  aria-hidden
                />
                {showProjectDetails ? 'Hide' : 'Add'} commercial &amp; technical detail
              </button>

              {showProjectDetails && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <TextInput
                    label="Estimated Quantity"
                    value={draft.estimated_quantity}
                    onChange={(e) => set('estimated_quantity', e.target.value)}
                  />
                  <TextInput
                    label="Expected Machine Quantity"
                    inputMode="numeric"
                    value={draft.expected_machine_quantity}
                    onChange={(e) => set('expected_machine_quantity', e.target.value)}
                  />
                  <TextInput
                    label="Expected Project Value"
                    inputMode="numeric"
                    hint="INR"
                    value={draft.expected_project_value}
                    onChange={(e) => set('expected_project_value', e.target.value)}
                  />
                  <TextInput
                    label="Current Supplier"
                    value={draft.current_supplier}
                    onChange={(e) => set('current_supplier', e.target.value)}
                  />
                  <TextInput
                    label="Existing Technology"
                    value={draft.existing_technology}
                    onChange={(e) => set('existing_technology', e.target.value)}
                  />
                  <TextInput
                    label="Target Technology"
                    value={draft.target_technology}
                    onChange={(e) => set('target_technology', e.target.value)}
                  />
                  <div className="sm:col-span-2">
                    <TextInput
                      label="Production Location"
                      value={draft.production_location}
                      onChange={(e) => set('production_location', e.target.value)}
                    />
                  </div>
                </div>
              )}
            </Section>
          </>
        )}

        {step === 3 && (
          <>
            <Section title="Project Stage">
              <ChipGroup
                options={PROJECT_STAGES}
                value={draft.project_stage as (typeof PROJECT_STAGES)[number] | null}
                onChange={(v) => set('project_stage', v)}
                columns={2}
              />
            </Section>

            <Section title="Timeline">
              <ChipGroup
                options={TIMELINES}
                value={draft.timeline as (typeof TIMELINES)[number] | null}
                onChange={(v) => set('timeline', v)}
                columns={3}
              />
            </Section>

            <Section title="Lead Score" description="Calculated from the captured information">
              <div className="flex items-center gap-4">
                <ScoreDial score={scoring.score} size={84} />
                <ul className="min-w-0 flex-1 space-y-1">
                  {scoring.contributions.map((c) => (
                    <li key={c.key} className="flex items-center justify-between gap-2 text-xs">
                      <span className={c.earned ? 'text-mist-300' : 'text-ink-500'}>{c.label}</span>
                      <span
                        className={`shrink-0 tabular-nums ${c.earned ? 'text-beam-300' : 'text-ink-500'}`}
                      >
                        {c.earned ? `+${c.points}` : '—'}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </Section>

            <Section title="Lead Priority" description="Override the suggestion if you disagree">
              <PriorityPicker
                value={effectivePriority}
                recommended={scoring.priority}
                onChange={(p) => {
                  setPriorityTouched(true);
                  set('priority', p);
                }}
              />
            </Section>
          </>
        )}

        {step === 4 && (
          <>
            <Section title="Notes & Next Action">
              <div className="space-y-4">
                <TextArea
                  label="Salesperson Notes"
                  rows={5}
                  value={draft.notes}
                  onChange={(e) => set('notes', e.target.value)}
                  placeholder="What was discussed, who else was present, anything the follow-up owner needs to know."
                />
                <ChipGroup
                  label="Next Action"
                  options={NEXT_ACTIONS}
                  value={draft.next_action as (typeof NEXT_ACTIONS)[number] | null}
                  onChange={(v) => set('next_action', v)}
                  columns={2}
                />
                <TextInput
                  label="Follow-up Date"
                  type="date"
                  value={draft.next_follow_up_date}
                  onChange={(e) => set('next_follow_up_date', e.target.value)}
                />
              </div>
            </Section>

            <Section title="Ownership & Source">
              <div className="grid gap-3 sm:grid-cols-2">
                <Select
                  label="Lead Owner"
                  value={draft.owner_id ?? ''}
                  disabled={!canAssign}
                  hint={canAssign ? undefined : 'Assigned to you'}
                  onChange={(e) => set('owner_id', e.target.value || null)}
                  placeholder="Unassigned"
                  options={owners.map((o) => ({
                    value: o.id,
                    label: o.owner_type ? `${o.full_name} · ${o.owner_type}` : o.full_name,
                  }))}
                />
                <Select
                  label="Lead Source"
                  value={draft.source}
                  onChange={(e) => set('source', e.target.value)}
                  options={LEAD_SOURCES.map((s) => ({ value: s.slug, label: s.name }))}
                />
              </div>
            </Section>

            <Section title="Consent">
              <Checkbox checked={draft.consent} onChange={(v) => set('consent', v)}>
                {CONSENT_TEXT}
              </Checkbox>
              {errors.consent && (
                <p className="mt-2 text-xs text-hot-500" role="alert">
                  {errors.consent}
                </p>
              )}
            </Section>
          </>
        )}
      </div>

      {saveError && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2 rounded-lg border border-hot-500/40 bg-hot-500/10 p-3 text-sm text-hot-500"
        >
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{saveError}</span>
        </div>
      )}

      {/* Sticky action bar — Save is reachable from every step, because a
          conversation can end at any moment and a partial lead beats none. */}
      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-ink-700 bg-ink-900/95 px-3 py-2.5 backdrop-blur lg:bottom-0 lg:px-5 safe-bottom">
        <div className="mx-auto flex max-w-3xl items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0 || saving}
            className="shrink-0"
          >
            <ArrowLeft className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">Back</span>
          </Button>

          <div className="hidden min-w-0 flex-1 items-center gap-2 sm:flex">
            <ScoreDial score={scoring.score} size={40} />
            <span className="truncate text-xs text-mist-500">
              {draft.full_name || 'New lead'}
              {draft.company_name ? ` · ${draft.company_name}` : ''}
            </span>
          </div>

          {!isLast && (
            <Button variant="secondary" onClick={() => setStep((s) => s + 1)} disabled={saving}>
              Next
              <ArrowRight className="size-4" aria-hidden />
            </Button>
          )}

          <Button onClick={handleSave} disabled={saving} className="flex-1 sm:flex-none">
            {saving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden />
                Saving…
              </>
            ) : (
              <>
                <Save className="size-4" aria-hidden />
                Save Lead
              </>
            )}
          </Button>
        </div>
      </div>

      {scannerOpen && (
        <BusinessCardScanner
          onClose={() => setScannerOpen(false)}
          onApply={(fields) => {
            setDraft((d) => ({
              ...d,
              full_name: fields.full_name || d.full_name,
              company_name: fields.company_name || d.company_name,
              designation: fields.designation || d.designation,
              email: fields.email || d.email,
              mobile: fields.mobile || d.mobile,
              website: fields.website || d.website,
              city: fields.city || d.city,
            }));
            setScannerOpen(false);
          }}
        />
      )}
    </div>
  );
}

function StepBar({ step, onSelect }: { step: number; onSelect: (i: number) => void }) {
  return (
    <ol className="flex gap-1.5">
      {STEPS.map((label, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <li key={label} className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelect(i)}
              className="w-full text-left"
              aria-current={active ? 'step' : undefined}
            >
              <span
                className={`block h-1 rounded-full ${
                  active ? 'bg-beam-400' : done ? 'bg-beam-600' : 'bg-ink-700'
                }`}
              />
              <span
                className={`mt-1.5 block truncate text-[10px] font-medium tracking-wide uppercase ${
                  active ? 'text-beam-300' : 'text-mist-500'
                }`}
              >
                {label}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-card)] border border-ink-700 bg-ink-850/80">
      <header className="border-b border-ink-700 px-4 py-3">
        <h2 className="text-sm font-semibold tracking-wide text-mist-100 uppercase">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-mist-500">{description}</p>}
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}
