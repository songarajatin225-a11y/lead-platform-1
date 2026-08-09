'use client';

import { z } from 'zod';
import { getSupabase } from '@/lib/supabase/client';
import type { ActivityType } from '@/lib/database.types';

/**
 * Browser-side writes, replacing the server actions a static export cannot run.
 *
 * Every validation here is a usability check that produces a clean message —
 * none of it is the security boundary. The RLS policies decide what actually
 * lands: management writes return zero rows, a salesperson can only touch
 * their own leads, and `created_by` is checked against `auth.uid()` so a lead
 * cannot be filed under someone else. Those rules hold whether the caller is
 * this module or a hand-written fetch.
 */

export type Result = { ok: true } | { ok: false; error: string };

const uuid = z.string().uuid();

function fail(message: string): Result {
  return { ok: false, error: message };
}

async function currentUserId(): Promise<string | null> {
  const {
    data: { user },
  } = await getSupabase().auth.getUser();
  return user?.id ?? null;
}

async function logActivity(
  leadId: string,
  type: ActivityType,
  title: string,
  description?: string | null,
) {
  const actorId = await currentUserId();
  await getSupabase().from('lead_activities').insert({
    lead_id: leadId,
    type,
    title,
    description: description ?? null,
    actor_id: actorId,
    metadata: {},
  });
}

/* --------------------------------- leads -------------------------------- */

export async function updateLeadStatus(leadId: string, status: string): Promise<Result> {
  if (!uuid.safeParse(leadId).success) return fail('Invalid lead');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const { error, count } = await getSupabase()
    .from('leads')
    .update({ status: status as never, updated_by: userId }, { count: 'exact' })
    .eq('id', leadId);

  if (error) return fail(error.message);
  // A management account passes every check in this file and still updates
  // nothing, because the policy filters the row out. Say so rather than
  // reporting a success that did not happen.
  if (count === 0) return fail('You do not have permission to change this lead.');

  await logActivity(leadId, 'status_changed', `Status changed to ${status.replace(/_/g, ' ')}`);
  return { ok: true };
}

export async function updateLeadPriority(leadId: string, priority: string): Promise<Result> {
  if (!uuid.safeParse(leadId).success) return fail('Invalid lead');
  if (!['HOT', 'WARM', 'COLD'].includes(priority)) return fail('Invalid priority');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const { error, count } = await getSupabase()
    .from('leads')
    .update({ priority: priority as never, updated_by: userId }, { count: 'exact' })
    .eq('id', leadId);

  if (error) return fail(error.message);
  if (count === 0) return fail('You do not have permission to change this lead.');

  await logActivity(leadId, 'priority_changed', `Priority changed to ${priority}`);
  return { ok: true };
}

export async function assignLead(leadId: string, ownerId: string | null): Promise<Result> {
  if (!uuid.safeParse(leadId).success) return fail('Invalid lead');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const supabase = getSupabase();
  const { error, count } = await supabase
    .from('leads')
    .update({ owner_id: ownerId, updated_by: userId }, { count: 'exact' })
    .eq('id', leadId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can reassign leads.');

  let ownerName = 'Unassigned';
  if (ownerId) {
    const { data } = await supabase.from('users').select('full_name').eq('id', ownerId).maybeSingle();
    ownerName = data?.full_name ?? 'a user';
  }

  await logActivity(leadId, 'lead_assigned', `Assigned to ${ownerName}`);
  return { ok: true };
}

export async function addLeadNote(leadId: string, note: string): Promise<Result> {
  if (!uuid.safeParse(leadId).success) return fail('Invalid lead');

  const trimmed = note.trim();
  if (trimmed.length === 0) return fail('Note is empty');
  if (trimmed.length > 5000) return fail('Note is too long');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const supabase = getSupabase();

  const [{ data: lead }, { data: profile }] = await Promise.all([
    supabase.from('leads').select('notes').eq('id', leadId).maybeSingle(),
    supabase.from('users').select('full_name').eq('id', userId).maybeSingle(),
  ]);

  const stamp = new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
  const entry = `[${stamp} · ${profile?.full_name ?? 'Unknown'}] ${trimmed}`;
  const combined = lead?.notes ? `${lead.notes}\n\n${entry}` : entry;

  const { error, count } = await supabase
    .from('leads')
    .update({ notes: combined, updated_by: userId }, { count: 'exact' })
    .eq('id', leadId);

  if (error) return fail(error.message);
  if (count === 0) return fail('You do not have permission to add notes to this lead.');

  await logActivity(leadId, 'note_added', 'Note added', trimmed);
  return { ok: true };
}

const leadEditSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter a name'),
  company_name: z.string().trim().min(2, 'Enter a company name'),
  email: z.string().trim().email('Enter a valid email address').nullable().or(z.literal('')),
});

export async function updateLeadDetails(
  leadId: string,
  values: Record<string, string | null>,
): Promise<Result> {
  if (!uuid.safeParse(leadId).success) return fail('Invalid lead');

  const parsed = leadEditSchema.safeParse(values);
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? 'Check the highlighted fields');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const payload = Object.fromEntries(
    Object.entries(values).map(([k, v]) => [k, v === '' ? null : v]),
  );

  const { error, count } = await getSupabase()
    .from('leads')
    .update({ ...payload, updated_by: userId } as never, { count: 'exact' })
    .eq('id', leadId);

  if (error) return fail(error.message);
  if (count === 0) return fail('You do not have permission to edit this lead.');

  await logActivity(leadId, 'lead_updated', 'Lead details updated');
  return { ok: true };
}

/* ------------------------------ follow-ups ------------------------------ */

export async function createFollowUp(input: {
  leadId: string;
  dueDate: string;
  action: string;
  ownerId: string | null;
  notes?: string;
}): Promise<Result> {
  if (!uuid.safeParse(input.leadId).success) return fail('Invalid lead');
  if (!input.dueDate) return fail('Choose a follow-up date');
  if (!input.action) return fail('Choose an action');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const supabase = getSupabase();

  const { error } = await supabase.from('follow_ups').insert({
    lead_id: input.leadId,
    due_date: input.dueDate,
    action: input.action,
    owner_id: input.ownerId,
    notes: input.notes?.trim() || null,
    status: 'pending',
    created_by: userId,
  });

  if (error) {
    return fail(
      error.message.includes('row-level security')
        ? 'You do not have permission to add a follow-up to this lead.'
        : error.message,
    );
  }

  // Mirrored onto the lead so lists and the dashboard can show the next
  // follow-up date without joining follow_ups on every row.
  await supabase
    .from('leads')
    .update({ next_follow_up_date: input.dueDate, updated_by: userId })
    .eq('id', input.leadId);

  await logActivity(input.leadId, 'follow_up_created', `Follow-up scheduled: ${input.action}`);
  return { ok: true };
}

export async function resolveFollowUp(
  followUpId: string,
  status: 'completed' | 'rescheduled' | 'no_response' | 'not_interested',
  opts: { outcomeNotes?: string; newDueDate?: string } = {},
): Promise<Result> {
  if (!uuid.safeParse(followUpId).success) return fail('Invalid follow-up');

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const supabase = getSupabase();

  const { data: followUp } = await supabase
    .from('follow_ups')
    .select('lead_id')
    .eq('id', followUpId)
    .maybeSingle();

  if (!followUp) return fail('Follow-up not found');

  if (status === 'rescheduled') {
    if (!opts.newDueDate) return fail('Choose a new date');

    // Rescheduling moves the existing row rather than closing it — the
    // follow-up is still outstanding, just later.
    const { error } = await supabase
      .from('follow_ups')
      .update({
        due_date: opts.newDueDate,
        status: 'pending',
        outcome_notes: opts.outcomeNotes?.trim() || null,
      })
      .eq('id', followUpId);

    if (error) return fail(error.message);

    await supabase
      .from('leads')
      .update({ next_follow_up_date: opts.newDueDate, updated_by: userId })
      .eq('id', followUp.lead_id);

    await logActivity(
      followUp.lead_id,
      'follow_up_created',
      `Follow-up rescheduled to ${opts.newDueDate}`,
    );
    return { ok: true };
  }

  const { error } = await supabase
    .from('follow_ups')
    .update({
      status,
      completed_at: new Date().toISOString(),
      outcome_notes: opts.outcomeNotes?.trim() || null,
    })
    .eq('id', followUpId);

  if (error) return fail(error.message);

  await logActivity(
    followUp.lead_id,
    'follow_up_completed',
    `Follow-up marked ${status.replace(/_/g, ' ')}`,
    opts.outcomeNotes ?? null,
  );
  return { ok: true };
}

/* --------------------------------- admin -------------------------------- */

const exhibitionSchema = z.object({
  name: z.string().trim().min(3, 'Enter an exhibition name'),
  code: z
    .string()
    .trim()
    .min(2)
    .max(12)
    .regex(/^[A-Z0-9]+$/, 'Code must be uppercase letters and digits, e.g. PROD26'),
});

export async function createExhibition(input: {
  name: string;
  code: string;
  city?: string;
  venue?: string;
  start_date?: string;
  end_date?: string;
}): Promise<Result> {
  const parsed = exhibitionSchema.safeParse(input);
  if (!parsed.success) return fail(parsed.error.issues[0].message);

  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const { error } = await getSupabase().from('exhibitions').insert({
    name: input.name.trim(),
    code: input.code.trim(),
    city: input.city?.trim() || null,
    venue: input.venue?.trim() || null,
    start_date: input.start_date || null,
    end_date: input.end_date || null,
    is_active: false,
    created_by: userId,
    updated_by: userId,
  });

  if (error) {
    if (error.message.includes('duplicate')) {
      // The unique code is what keeps lead IDs unambiguous across shows.
      return fail(`Exhibition code "${input.code}" is already in use.`);
    }
    return fail(
      error.message.includes('row-level security')
        ? 'Only administrators can create exhibitions.'
        : error.message,
    );
  }

  return { ok: true };
}

export async function setActiveExhibition(exhibitionId: string): Promise<Result> {
  const userId = await currentUserId();
  if (!userId) return fail('Not signed in');

  const supabase = getSupabase();

  // Exactly one exhibition is active at a time — it is what the booth app
  // defaults to and what the login screen advertises.
  const { error: clearError } = await supabase
    .from('exhibitions')
    .update({ is_active: false, updated_by: userId })
    .neq('id', exhibitionId);

  if (clearError) return fail(clearError.message);

  const { error, count } = await supabase
    .from('exhibitions')
    .update({ is_active: true, updated_by: userId }, { count: 'exact' })
    .eq('id', exhibitionId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can change the active exhibition.');

  return { ok: true };
}

export async function toggleProduct(productId: string, isActive: boolean): Promise<Result> {
  const { error, count } = await getSupabase()
    .from('products')
    .update({ is_active: isActive }, { count: 'exact' })
    .eq('id', productId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can change products.');
  return { ok: true };
}

export async function createProduct(input: {
  name: string;
  category: 'LASER' | 'AUTOMATION';
}): Promise<Result> {
  const name = input.name.trim();
  if (name.length < 2) return fail('Enter a product name');
  if (!['LASER', 'AUTOMATION'].includes(input.category)) return fail('Choose a category');

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

  const { error } = await getSupabase()
    .from('products')
    .insert({ name, slug, category: input.category, sort_order: 999, is_active: true });

  if (error) {
    if (error.message.includes('duplicate')) return fail('A product with this name already exists.');
    return fail(
      error.message.includes('row-level security')
        ? 'Only administrators can add products.'
        : error.message,
    );
  }

  return { ok: true };
}

export async function updateScoringRule(ruleId: string, points: number): Promise<Result> {
  if (!Number.isFinite(points) || points < 0 || points > 100) {
    return fail('Points must be between 0 and 100');
  }

  const { error, count } = await getSupabase()
    .from('lead_scores')
    .update({ points: Math.round(points) }, { count: 'exact' })
    .eq('id', ruleId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can change scoring.');
  return { ok: true };
}

export async function toggleScoringRule(ruleId: string, isActive: boolean): Promise<Result> {
  const { error, count } = await getSupabase()
    .from('lead_scores')
    .update({ is_active: isActive }, { count: 'exact' })
    .eq('id', ruleId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can change scoring.');
  return { ok: true };
}

export async function setUserRole(
  userId: string,
  roleKey: string,
  currentUser: string,
): Promise<Result> {
  if (userId === currentUser) {
    // Without this an admin can demote themselves and lock the organisation
    // out of every admin surface with no way back short of SQL access.
    return fail('You cannot change your own role.');
  }

  const key = (['admin', 'sales', 'management'] as const).find((r) => r === roleKey);
  if (!key) return fail('Unknown role');

  const supabase = getSupabase();
  const { data: role } = await supabase.from('roles').select('id').eq('key', key).maybeSingle();
  if (!role) return fail('Unknown role');

  const { error, count } = await supabase
    .from('users')
    .update({ role_id: role.id }, { count: 'exact' })
    .eq('id', userId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can change roles.');
  return { ok: true };
}

export async function setUserActive(
  userId: string,
  isActive: boolean,
  currentUser: string,
): Promise<Result> {
  if (userId === currentUser) return fail('You cannot deactivate your own account.');

  const { error, count } = await getSupabase()
    .from('users')
    .update({ is_active: isActive }, { count: 'exact' })
    .eq('id', userId);

  if (error) return fail(error.message);
  if (count === 0) return fail('Only administrators can deactivate accounts.');
  return { ok: true };
}

/** Records a lead export in the audit trail via the SECURITY DEFINER RPC —
 *  `audit_logs` has no client INSERT policy, so a direct insert is refused. */
export async function logExport(rows: number, format: 'csv' | 'xlsx'): Promise<void> {
  try {
    await getSupabase().rpc('log_export_audit', { p_rows: rows, p_format: format });
  } catch {
    // The audit entry matters, but never at the cost of the export itself.
  }
}
