"use client";

import { createBrowserClient } from "@supabase/ssr";
import { env } from "@/lib/env";

/**
 * Browser Supabase client (anon key only). Used on interactive pages for
 * Supabase Auth (admin login) where the session is held in cookies.
 * Never place the service-role key here.
 */
export function createClient() {
  return createBrowserClient(env.supabaseUrl, env.supabaseAnonKey);
}
