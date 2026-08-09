'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from '../database.types';

/**
 * Browser Supabase client. Only ever reads the anon key — the service-role
 * key must never be imported into a module that ships to the browser.
 */
export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      'Supabase environment variables are missing. Copy .env.example to .env.local and fill in ' +
        'NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}

/** Module-level singleton — repeated createClient() calls in client components
 *  would otherwise each open their own auth listener and token refresh timer. */
let browserClient: ReturnType<typeof createClient> | null = null;

export function getSupabase() {
  if (!browserClient) browserClient = createClient();
  return browserClient;
}
