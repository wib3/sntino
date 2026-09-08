import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { getCustomerForUser } from "@/lib/customer";
import { isSupabaseConfigured } from "@/lib/env";
import type { Customer } from "@/lib/types";

/**
 * Customer session helpers (mirror of require-admin.ts for the account area).
 *
 * Middleware only checks that *some* auth user is present (admin and customer
 * share one Supabase Auth pool); these helpers confirm the user is a customer
 * by resolving their `customers.user_id` row. Reads run through the service-role
 * client with ownership enforced by user_id — no RLS change needed.
 */

export interface AccountSession {
  user: User;
  /** The linked customer row, or null before their first booking creates one. */
  customer: Customer | null;
}

/** Cheap "is anyone signed in" check for the header — no network call. */
export async function hasAuthCookie(): Promise<boolean> {
  const cookieStore = await cookies();
  return cookieStore
    .getAll()
    .some((c) => c.name.endsWith("-auth-token"));
}

/**
 * The signed-in user from the cookie session, or null when Supabase isn't
 * configured or there's no session. Callers that need to distinguish
 * "not signed in" from "signed in but not yet a customer" use this.
 */
export async function getAccountUser(): Promise<User | null> {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user ?? null;
}

/**
 * Full session: the user plus their linked customer row (which may be null).
 * Returns null only when there's no signed-in user.
 */
export async function getAccountSession(): Promise<AccountSession | null> {
  const user = await getAccountUser();
  if (!user) return null;
  const customer = await getCustomerForUser(user.id);
  return { user, customer };
}

/** Redirects to the customer sign-in when no one is signed in. */
export async function requireAccountSession(): Promise<AccountSession> {
  const session = await getAccountSession();
  if (!session) redirect("/account/login");
  return session;
}
