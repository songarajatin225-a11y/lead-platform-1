'use client';

import { getSupabase } from '@/lib/supabase/client';
import { LEAD_SOURCES, LEAD_STATUSES, PRIORITIES, PROJECT_STAGES } from '@/lib/constants';
import type {
  ExhibitionRow,
  IndustryRow,
  LeadRow,
  LeadScoreRuleRow,
  LeadSourceSlug,
  LeadStatusSlug,
  Priority,
  ProductRow,
  ProjectStage,
} from '@/lib/database.types';
import type { AnalyticsLead } from '@/lib/analytics';

/**
 * Browser-side reads.
 *
 * These replace the server modules the app used before the static export.
 * The queries are identical — what changed is where they run. RLS decides the
 * row set either way, so a salesperson calling this from devtools gets the
 * same rows the server would have handed them.
 */

const LEAD_SELECT = `
  *,
  industries ( name ),
  users!leads_owner_id_fkey ( full_name ),
  lead_products ( products ( name, category ) )
`;

export type LeadWithRelations = LeadRow & {
  industries: { name: string } | null;
  users: { full_name: string } | null;
  lead_products: { products: { name: string; category: string } | null }[];
};

export interface LeadFilters {
  exhibitionId?: string | null;
  q?: string;
  priority?: string;
  status?: string;
  industryId?: string;
  productId?: string;
  ownerId?: string;
  projectStage?: string;
  source?: string;
  from?: string;
  to?: string;
}

/** Narrows a query-string value against its allowed set, so a hand-edited URL
 *  drops the filter rather than reaching PostgREST. */
function oneOf<T extends string>(value: string | undefined, allowed: readonly T[]): T | undefined {
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function parseFilters(params: URLSearchParams): LeadFilters {
  return {
    q: params.get('q') ?? undefined,
    priority: params.get('priority') ?? undefined,
    status: params.get('status') ?? undefined,
    industryId: params.get('industry') ?? undefined,
    productId: params.get('product') ?? undefined,
    ownerId: params.get('owner') ?? undefined,
    projectStage: params.get('stage') ?? undefined,
    source: params.get('source') ?? undefined,
    from: params.get('from') ?? undefined,
    to: params.get('to') ?? undefined,
  };
}

export async function queryLeads(
  filters: LeadFilters,
  opts: { limit?: number; offset?: number } = {},
): Promise<{ leads: LeadWithRelations[]; count: number }> {
  const { limit = 50, offset = 0 } = opts;
  const supabase = getSupabase();

  let query = supabase
    .from('leads')
    .select(LEAD_SELECT, { count: 'exact' })
    .order('created_at', { ascending: false });

  const priority = oneOf<Priority>(filters.priority, PRIORITIES);
  const status = oneOf<LeadStatusSlug>(filters.status, LEAD_STATUSES.map((s) => s.slug));
  const stage = oneOf<ProjectStage>(filters.projectStage, PROJECT_STAGES);
  const source = oneOf<LeadSourceSlug>(filters.source, LEAD_SOURCES.map((s) => s.slug));

  if (filters.exhibitionId) query = query.eq('exhibition_id', filters.exhibitionId);
  if (priority) query = query.eq('priority', priority);
  if (status) query = query.eq('status', status);
  if (filters.industryId) query = query.eq('industry_id', filters.industryId);
  if (filters.ownerId) query = query.eq('owner_id', filters.ownerId);
  if (stage) query = query.eq('project_stage', stage);
  if (source) query = query.eq('source', source);
  if (filters.from) query = query.gte('created_at', `${filters.from}T00:00:00Z`);
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59Z`);

  if (filters.q?.trim()) {
    // Commas and parentheses terminate a PostgREST `or` expression, so a
    // search for "Acme, Inc." would otherwise build a malformed filter.
    const safe = filters.q.trim().replace(/[,()*]/g, ' ').trim();
    if (safe) {
      query = query.or(
        [
          `full_name.ilike.%${safe}%`,
          `company_name.ilike.%${safe}%`,
          `email.ilike.%${safe}%`,
          `mobile.ilike.%${safe}%`,
          `lead_code.ilike.%${safe}%`,
        ].join(','),
      );
    }
  }

  if (filters.productId) {
    const { data: ids } = await supabase
      .from('lead_products')
      .select('lead_id')
      .eq('product_id', filters.productId);

    const leadIds = (ids ?? []).map((r) => r.lead_id);
    if (leadIds.length === 0) return { leads: [], count: 0 };
    query = query.in('id', leadIds);
  }

  const { data, count, error } = await query.range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);

  return { leads: (data ?? []) as unknown as LeadWithRelations[], count: count ?? 0 };
}

export async function getLead(id: string): Promise<LeadWithRelations | null> {
  const { data, error } = await getSupabase()
    .from('leads')
    .select(LEAD_SELECT)
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return (data as unknown as LeadWithRelations) ?? null;
}

export async function getLeadActivities(leadId: string) {
  const { data } = await getSupabase()
    .from('lead_activities')
    .select('*, users ( full_name )')
    .eq('lead_id', leadId)
    .order('created_at', { ascending: false })
    .limit(100);

  return data ?? [];
}

export async function getLeadFollowUps(leadId: string) {
  const { data } = await getSupabase()
    .from('follow_ups')
    .select('*, users!follow_ups_owner_id_fkey ( full_name )')
    .eq('lead_id', leadId)
    .order('due_date', { ascending: true });

  return data ?? [];
}

/* ------------------------------ exhibitions ----------------------------- */

const EXHIBITION_KEY = 'teal.exhibition_id';

export async function listExhibitions(): Promise<ExhibitionRow[]> {
  const { data } = await getSupabase()
    .from('exhibitions')
    .select('*')
    .order('start_date', { ascending: false, nullsFirst: false });

  return data ?? [];
}

export function getStoredExhibitionId(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(EXHIBITION_KEY);
}

export function storeExhibitionId(id: string) {
  window.localStorage.setItem(EXHIBITION_KEY, id);
}

/** The exhibition the UI should act on: the stored choice if it still exists,
 *  otherwise whichever one is marked active. */
export function resolveExhibition(
  all: ExhibitionRow[],
  storedId: string | null,
): ExhibitionRow | null {
  if (all.length === 0) return null;
  const stored = storedId ? all.find((e) => e.id === storedId) : undefined;
  return stored ?? all.find((e) => e.is_active) ?? all[0];
}

/* ------------------------------- reference ------------------------------ */

export interface ReferenceData {
  industries: IndustryRow[];
  products: ProductRow[];
  owners: { id: string; full_name: string; owner_type: string | null; email: string }[];
  scoringRules: LeadScoreRuleRow[];
}

export async function getReferenceData(): Promise<ReferenceData> {
  const supabase = getSupabase();

  const [industries, products, owners, scoringRules] = await Promise.all([
    supabase.from('industries').select('*').eq('is_active', true).order('sort_order'),
    supabase.from('products').select('*').eq('is_active', true).order('sort_order'),
    supabase
      .from('users')
      .select('id, full_name, owner_type, email')
      .eq('is_active', true)
      .order('full_name'),
    supabase.from('lead_scores').select('*').order('sort_order'),
  ]);

  return {
    industries: industries.data ?? [],
    products: products.data ?? [],
    owners: owners.data ?? [],
    scoringRules: scoringRules.data ?? [],
  };
}

/* ------------------------------- analytics ------------------------------ */

const ANALYTICS_COLUMNS = `
  id, created_at, priority, status, industry_id, owner_id, project_stage,
  timeline, expected_project_value, next_follow_up_date, requirement_types,
  industries ( name ),
  users!leads_owner_id_fkey ( full_name ),
  lead_products ( products ( name, category ) )
`;

export async function fetchAnalyticsLeads(filters: {
  exhibitionId?: string | null;
  ownerId?: string;
  industryId?: string;
  priority?: string;
  from?: string;
  to?: string;
}): Promise<AnalyticsLead[]> {
  const supabase = getSupabase();
  let query = supabase.from('leads').select(ANALYTICS_COLUMNS).limit(5000);

  if (filters.exhibitionId) query = query.eq('exhibition_id', filters.exhibitionId);
  if (filters.ownerId) query = query.eq('owner_id', filters.ownerId);
  if (filters.industryId) query = query.eq('industry_id', filters.industryId);

  const priority = PRIORITIES.find((p) => p === filters.priority);
  if (priority) query = query.eq('priority', priority);
  if (filters.from) query = query.gte('created_at', `${filters.from}T00:00:00Z`);
  if (filters.to) query = query.lte('created_at', `${filters.to}T23:59:59Z`);

  const { data } = await query;
  return (data ?? []) as unknown as AnalyticsLead[];
}

/* ------------------------------ follow-ups ------------------------------ */

export async function getPendingFollowUps(exhibitionId: string | null) {
  const { data } = await getSupabase()
    .from('follow_ups')
    .select(
      `id, due_date, action, notes, status,
       leads!inner ( id, lead_code, full_name, company_name, priority, exhibition_id ),
       users!follow_ups_owner_id_fkey ( full_name )`,
    )
    .eq('status', 'pending')
    .order('due_date', { ascending: true })
    .limit(500);

  const rows = (data ?? []) as unknown as {
    leads: { exhibition_id: string } | null;
  }[];

  // Filtered here because the exhibition lives on the joined lead, and
  // PostgREST cannot filter a nested relation while still returning the parent.
  return exhibitionId ? rows.filter((r) => r.leads?.exhibition_id === exhibitionId) : rows;
}

/* --------------------------------- admin -------------------------------- */

export async function getUsersWithRoles() {
  const { data } = await getSupabase()
    .from('users')
    .select('id, email, full_name, owner_type, is_active, roles ( key, name )')
    .order('full_name');

  return data ?? [];
}

export async function getRoles() {
  const { data } = await getSupabase().from('roles').select('id, key, name').order('key');
  return data ?? [];
}

export async function getAllProducts(): Promise<ProductRow[]> {
  const { data } = await getSupabase()
    .from('products')
    .select('*')
    .order('category')
    .order('sort_order');

  return data ?? [];
}

export async function getScoringRules(): Promise<LeadScoreRuleRow[]> {
  const { data } = await getSupabase().from('lead_scores').select('*').order('sort_order');
  return data ?? [];
}

export async function getAuditLogs() {
  const { data } = await getSupabase()
    .from('audit_logs')
    .select('id, action, entity_type, entity_id, actor_email, changes, created_at')
    .order('created_at', { ascending: false })
    .limit(300);

  return data ?? [];
}
