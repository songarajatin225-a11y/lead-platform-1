'use client';

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { LeadInsert } from '../database.types';

/**
 * On-device storage for offline capture.
 *
 * Exhibition wifi is unreliable by nature — a hall full of people, one shared
 * AP per zone. The app therefore treats the network as optional: every lead is
 * written to IndexedDB first and only then pushed to Supabase. Nothing in the
 * capture flow awaits a network round-trip.
 */

const DB_NAME = 'teal-leadconnect';
const DB_VERSION = 1;

export interface QueuedLead {
  /** Same value as `leads.client_uuid`. Primary key here and unique in
   *  Postgres, which is what makes replaying the queue idempotent. */
  client_uuid: string;
  payload: LeadInsert;
  /** Product IDs selected for this lead, written to `lead_products` on sync. */
  product_ids: string[];
  queued_at: string;
  attempts: number;
  last_error: string | null;
}

/** Reference data mirrored locally so the capture form works with no network. */
export interface CachedRef {
  key: string;
  value: unknown;
  cached_at: string;
}

interface TealDB extends DBSchema {
  queue: {
    key: string;
    value: QueuedLead;
    indexes: { queued_at: string };
  };
  refs: {
    key: string;
    value: CachedRef;
  };
  leads: {
    key: string;
    value: Record<string, unknown> & { id: string; updated_at?: string };
    indexes: { updated_at: string };
  };
}

let dbPromise: Promise<IDBPDatabase<TealDB>> | null = null;

function getDB() {
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB unavailable in this context');
  }
  if (!dbPromise) {
    dbPromise = openDB<TealDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('queue')) {
          const q = db.createObjectStore('queue', { keyPath: 'client_uuid' });
          q.createIndex('queued_at', 'queued_at');
        }
        if (!db.objectStoreNames.contains('refs')) {
          db.createObjectStore('refs', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('leads')) {
          const l = db.createObjectStore('leads', { keyPath: 'id' });
          l.createIndex('updated_at', 'updated_at');
        }
      },
    });
  }
  return dbPromise;
}

/** IndexedDB is unavailable in private-mode Safari and some embedded webviews.
 *  Callers degrade to online-only rather than losing the lead. */
export async function isOfflineStorageAvailable(): Promise<boolean> {
  try {
    await getDB();
    return true;
  } catch {
    return false;
  }
}

/* ----------------------------- queue ----------------------------- */

export async function enqueueLead(item: QueuedLead): Promise<void> {
  const db = await getDB();
  await db.put('queue', item);
}

export async function getQueue(): Promise<QueuedLead[]> {
  const db = await getDB();
  return db.getAllFromIndex('queue', 'queued_at');
}

export async function queueCount(): Promise<number> {
  try {
    const db = await getDB();
    return db.count('queue');
  } catch {
    return 0;
  }
}

export async function dequeueLead(clientUuid: string): Promise<void> {
  const db = await getDB();
  await db.delete('queue', clientUuid);
}

export async function markQueueError(clientUuid: string, error: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('queue', clientUuid);
  if (!existing) return;
  await db.put('queue', {
    ...existing,
    attempts: existing.attempts + 1,
    last_error: error,
  });
}

/* --------------------------- reference --------------------------- */

export async function cacheRef(key: string, value: unknown): Promise<void> {
  try {
    const db = await getDB();
    await db.put('refs', { key, value, cached_at: new Date().toISOString() });
  } catch {
    // Caching is best-effort; failure just means the next load needs network.
  }
}

export async function readRef<T>(key: string): Promise<T | null> {
  try {
    const db = await getDB();
    const row = await db.get('refs', key);
    return (row?.value as T) ?? null;
  } catch {
    return null;
  }
}

/* ------------------------- lead mirror --------------------------- */

export async function cacheLeads(leads: (Record<string, unknown> & { id: string })[]) {
  try {
    const db = await getDB();
    const tx = db.transaction('leads', 'readwrite');
    await Promise.all(leads.map((l) => tx.store.put(l)));
    await tx.done;
  } catch {
    /* best-effort */
  }
}

export async function readCachedLeads(): Promise<Record<string, unknown>[]> {
  try {
    const db = await getDB();
    return db.getAll('leads');
  } catch {
    return [];
  }
}

export async function clearAllLocalData(): Promise<void> {
  const db = await getDB();
  await Promise.all([db.clear('queue'), db.clear('refs'), db.clear('leads')]);
}
