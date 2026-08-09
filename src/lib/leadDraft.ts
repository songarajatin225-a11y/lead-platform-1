import { z } from 'zod';
import type { LeadInsert } from './database.types';

/**
 * The capture form's working shape. Kept separate from `LeadInsert` because
 * a half-filled draft is a legitimate state — booth conversations get
 * interrupted — while a row written to Postgres is not.
 */
export interface LeadDraft {
  full_name: string;
  company_name: string;
  designation: string;
  email: string;
  mobile: string;
  country: string;
  city: string;
  website: string;
  linkedin_url: string;

  industry_id: string | null;
  company_type: string | null;
  company_size: string | null;

  product_ids: string[];

  requirement_types: string[];
  requirement_description: string;

  project_name: string;
  application: string;
  estimated_quantity: string;
  expected_machine_quantity: string;
  expected_project_value: string;
  current_supplier: string;
  existing_technology: string;
  target_technology: string;
  production_location: string;

  project_stage: string | null;
  timeline: string | null;

  priority: 'HOT' | 'WARM' | 'COLD' | null;
  is_decision_maker: boolean;

  notes: string;
  next_action: string | null;
  next_follow_up_date: string;

  owner_id: string | null;
  source: string;
  consent: boolean;
}

export const EMPTY_DRAFT: LeadDraft = {
  full_name: '',
  company_name: '',
  designation: '',
  email: '',
  mobile: '',
  country: 'India',
  city: '',
  website: '',
  linkedin_url: '',
  industry_id: null,
  company_type: null,
  company_size: null,
  product_ids: [],
  requirement_types: [],
  requirement_description: '',
  project_name: '',
  application: '',
  estimated_quantity: '',
  expected_machine_quantity: '',
  expected_project_value: '',
  current_supplier: '',
  existing_technology: '',
  target_technology: '',
  production_location: '',
  project_stage: null,
  timeline: null,
  priority: null,
  is_decision_maker: false,
  notes: '',
  next_action: null,
  next_follow_up_date: '',
  owner_id: null,
  source: 'booth_staff',
  consent: false,
};

/**
 * Validation mirrors the database's NOT NULL columns and nothing more.
 *
 * A booth conversation lasts under a minute; rejecting a lead because the
 * website field is malformed loses TEAL the contact entirely. Only the three
 * fields that make a lead actionable are required.
 */
export const leadDraftSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter the visitor’s name'),
  company_name: z.string().trim().min(2, 'Enter the company name'),
  email: z
    .string()
    .trim()
    .min(1, 'Enter a business email')
    .email('Enter a valid email address'),
  mobile: z.string().trim().optional(),
  consent: z.literal(true, {
    errorMap: () => ({ message: 'Consent is required before saving this lead' }),
  }),
});

export type DraftErrors = Partial<Record<keyof LeadDraft, string>>;

export function validateDraft(draft: LeadDraft): DraftErrors {
  const result = leadDraftSchema.safeParse(draft);
  if (result.success) return {};

  const errors: DraftErrors = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0] as keyof LeadDraft;
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

function nullIfBlank(v: string): string | null {
  const t = v.trim();
  return t === '' ? null : t;
}

function numberOrNull(v: string): number | null {
  const t = v.trim();
  if (t === '') return null;
  // Booth staff type "12,50,000" or "₹5 Lakh" — strip anything non-numeric
  // rather than silently dropping the value.
  const cleaned = Number(t.replace(/[^0-9.]/g, ''));
  return Number.isFinite(cleaned) && cleaned > 0 ? cleaned : null;
}

/** Converts a validated draft into the row we send to Postgres. */
export function draftToInsert(
  draft: LeadDraft,
  opts: {
    clientUuid: string;
    exhibitionId: string;
    userId: string;
    score: number;
    scoreBreakdown: unknown;
    priorityAuto: 'HOT' | 'WARM' | 'COLD';
  },
): LeadInsert {
  const now = new Date().toISOString();

  return {
    client_uuid: opts.clientUuid,
    exhibition_id: opts.exhibitionId,

    full_name: draft.full_name.trim(),
    company_name: draft.company_name.trim(),
    designation: nullIfBlank(draft.designation),
    email: nullIfBlank(draft.email)?.toLowerCase() ?? null,
    mobile: nullIfBlank(draft.mobile),
    country: nullIfBlank(draft.country),
    city: nullIfBlank(draft.city),
    website: nullIfBlank(draft.website),
    linkedin_url: nullIfBlank(draft.linkedin_url),

    industry_id: draft.industry_id,
    company_type: (draft.company_type as LeadInsert['company_type']) ?? null,
    company_size: (draft.company_size as LeadInsert['company_size']) ?? null,

    requirement_types: draft.requirement_types as LeadInsert['requirement_types'],
    requirement_description: nullIfBlank(draft.requirement_description),

    project_name: nullIfBlank(draft.project_name),
    application: nullIfBlank(draft.application),
    estimated_quantity: nullIfBlank(draft.estimated_quantity),
    expected_machine_quantity: numberOrNull(draft.expected_machine_quantity),
    expected_project_value: numberOrNull(draft.expected_project_value),
    currency: 'INR',
    current_supplier: nullIfBlank(draft.current_supplier),
    existing_technology: nullIfBlank(draft.existing_technology),
    target_technology: nullIfBlank(draft.target_technology),
    production_location: nullIfBlank(draft.production_location),
    project_stage: (draft.project_stage as LeadInsert['project_stage']) ?? null,
    timeline: (draft.timeline as LeadInsert['timeline']) ?? null,

    priority: draft.priority ?? opts.priorityAuto,
    priority_auto: opts.priorityAuto,
    lead_score: opts.score,
    score_breakdown: opts.scoreBreakdown as LeadInsert['score_breakdown'],
    is_decision_maker: draft.is_decision_maker,

    status: 'new',
    source: draft.source as LeadInsert['source'],
    owner_id: draft.owner_id,

    notes: nullIfBlank(draft.notes),
    next_action: (draft.next_action as LeadInsert['next_action']) ?? null,
    next_follow_up_date: nullIfBlank(draft.next_follow_up_date),
    consent: draft.consent,
    business_card_url: null,
    voice_note_url: null,

    captured_at: now,
    created_by: opts.userId,
    updated_by: opts.userId,
  };
}
