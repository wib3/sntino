import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env, isSupabaseConfigured, requireSupabase } from "@/lib/env";

/**
 * Service-role Supabase client. Bypasses RLS — SERVER-ONLY. Used for customer
 * flows (account sign-up, booking, reading one's own orders) and public
 * read-only fetches, where access is guarded by validation in code instead
 * of RLS.
 *
 * Never import this module from a client component.
 */

let client: SupabaseClient | null = null;

export function isDbAvailable(): boolean {
  return isSupabaseConfigured();
}

export function getAdminClient(): SupabaseClient {
  requireSupabase();
  if (!client) {
    client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }
  return client;
}
