import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";

export interface AdminSession {
  user: User;
  supabase: SupabaseClient;
}

/**
 * Reads the cookie session and verifies the user is a member of `admins`.
 *
 * Returns an AdminSession for use in protected layouts/pages, or `null` when
 * the visitor isn't a logged-in admin (or Supabase isn't configured). The
 * caller decides: layouts `redirect()` to the login page, actions throw.
 */
export async function getAdminSession(): Promise<AdminSession | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // RLS: an admin can read their own row in `admins`; non-admins get nothing.
  const { data: adminRow } = await supabase
    .from("admins")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!adminRow) return null;

  return { user, supabase };
}

/** Convenience wrapper for pages/layouts: redirect to /admin/login when absent. */
export async function requireAdmin(): Promise<AdminSession> {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login?denied=1");
  return session;
}
