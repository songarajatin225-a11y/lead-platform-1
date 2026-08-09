'use client';

import { getSupabase } from '../supabase/client';
import {
  dequeueLead,
  getQueue,
  markQueueError,
  type QueuedLead,
} from './store';

export interface SyncOutcome {
  attempted: number;
  synced: number;
  failed: number;
  errors: string[];
}

/** A queued lead that keeps failing is parked rather than retried forever,
 *  so one malformed row cannot block the rest of the queue at the booth. */
const MAX_ATTEMPTS = 8;

let syncInFlight: Promise<SyncOutcome> | null = null;

/**
 * Pushes every queued lead to Supabase.
 *
 * Idempotency is the whole game here. `leads.client_uuid` is generated on the
 * device and carries a UNIQUE constraint in Postgres, so:
 *
 *   - a lead that already synced is skipped by `ignoreDuplicates`
 *   - a response lost to a dropped connection is retried safely
 *   - two devices replaying the same queue converge on one row
 *
 * `lead_code` is deliberately not sent — the database trigger assigns it, so
 * numbering stays gap-free whether a lead arrives live or hours later.
 */
export async function syncQueue(): Promise<SyncOutcome> {
  // Coalesce concurrent triggers (reconnect event + interval + manual tap).
  if (syncInFlight) return syncInFlight;

  syncInFlight = runSync().finally(() => {
    syncInFlight = null;
  });

  return syncInFlight;
}

async function runSync(): Promise<SyncOutcome> {
  const outcome: SyncOutcome = { attempted: 0, synced: 0, failed: 0, errors: [] };

  let queue: QueuedLead[];
  try {
    queue = await getQueue();
  } catch {
    return outcome;
  }

  if (queue.length === 0) return outcome;

  const supabase = getSupabase();

  // A queued lead is worthless without a session — RLS would reject the
  // insert. Leave the queue intact and retry after the user signs back in.
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return outcome;

  for (const item of queue) {
    if (item.attempts >= MAX_ATTEMPTS) continue;
    outcome.attempted += 1;

    try {
      await pushOne(item, user.id);
      await dequeueLead(item.client_uuid);
      outcome.synced += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await markQueueError(item.client_uuid, message);
      outcome.failed += 1;
      outcome.errors.push(`${item.payload.full_name}: ${message}`);
    }
  }

  return outcome;
}

async function pushOne(item: QueuedLead, userId: string): Promise<void> {
  const supabase = getSupabase();

  const payload = {
    ...item.payload,
    client_uuid: item.client_uuid,
    created_by: item.payload.created_by ?? userId,
  };

  const { error: upsertError } = await supabase
    .from('leads')
    .upsert(payload, { onConflict: 'client_uuid', ignoreDuplicates: true });

  if (upsertError) throw new Error(upsertError.message);

  // Re-read rather than trusting the upsert to return a row: with
  // ignoreDuplicates an already-synced lead returns nothing, and we still
  // need its id to attach product interest.
  const { data: lead, error: selectError } = await supabase
    .from('leads')
    .select('id')
    .eq('client_uuid', item.client_uuid)
    .maybeSingle();

  if (selectError) throw new Error(selectError.message);
  if (!lead) throw new Error('Lead did not persist');

  if (item.product_ids.length > 0) {
    const rows = item.product_ids.map((product_id) => ({
      lead_id: lead.id,
      product_id,
    }));
    const { error: productError } = await supabase
      .from('lead_products')
      .upsert(rows, { onConflict: 'lead_id,product_id', ignoreDuplicates: true });

    if (productError) throw new Error(productError.message);
  }
}

/**
 * `navigator.onLine` reports link state, not reachability — it stays true on a
 * captive-portal exhibition wifi that drops all traffic.
 *
 * On a static host there is no API route to probe, so this fetches a tiny
 * static file with a cache-busting query. `cache: 'no-store'` alone is not
 * enough: a service worker or an intermediary can still answer from cache and
 * report "online" for a connection that cannot reach anything.
 */
export async function isReallyOnline(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return false;

  const base = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${base}/health.txt?t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    clearTimeout(timer);
    return res.ok;
  } catch {
    return false;
  }
}
