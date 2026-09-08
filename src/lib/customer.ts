import "server-only";

import { getAdminClient } from "@/lib/supabase/admin";
import type { Customer } from "@/lib/types";

/**
 * Server-only helpers for linking auth users to `public.customers` rows and
 * keeping their profile current. Shared by customer sign-up and the booking
 * action so "find/adopt/create the customer for this user" lives in one place.
 *
 * These run through the service-role client (RLS-bypassing); ownership is
 * enforced here in code by matching `user_id` exactly.
 */

/** The customer row bound to an auth user, or null when none is linked yet. */
export async function getCustomerForUser(
  userId: string
): Promise<Customer | null> {
  const supabase = getAdminClient();
  const { data } = await supabase
    .from("customers")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  return (data as Customer | null) ?? null;
}

export interface CustomerProfileInput {
  full_name: string;
  /** Phone already normalized (digits only). */
  phoneKey: string;
  email?: string | null;
  address?: string | null;
}

/**
 * Returns the id of the customer row that belongs to `userId`, creating or
 * adopting one as needed:
 *
 *   1. an existing row already bound to this user (update its profile), else
 *   2. an unclaimed row matching this phone (adopt + backfill), else
 *   3. an unclaimed row matching this email (adopt + backfill), else
 *   4. a brand-new row bound to this user.
 *
 * Adoption only ever touches rows whose `user_id` is NULL, so we never steal a
 * phone/email that already belongs to another account.
 */
export async function adoptOrCreateCustomer(
  userId: string,
  input: CustomerProfileInput
): Promise<string> {
  const supabase = getAdminClient();

  // 1. Already linked — refresh their profile from this order/sign-up.
  const owned = await supabase
    .from("customers")
    .select("id")
    .eq("user_id", userId)
    .maybeSingle();
  if (owned.data) {
    const { error } = await supabase
      .from("customers")
      .update({
        full_name: input.full_name,
        phone: input.phoneKey,
        email: input.email?.trim() ? input.email.trim() : null,
        address: input.address?.trim() ? input.address.trim() : null,
      })
      .eq("id", owned.data.id);
    if (!error) return owned.data.id;
    // Fall through to re-resolve below if the update failed.
  }

  // 2. Unclaimed customer with the same phone.
  const byPhone = await supabase
    .from("customers")
    .select("id, full_name, email, user_id")
    .eq("phone", input.phoneKey)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (byPhone.data && byPhone.data.user_id === null) {
    return adoptRow(byPhone.data.id, userId, input);
  }

  // 3. Unclaimed customer with the same email (normalized, case-insensitive).
  if (input.email?.trim()) {
    const byEmail = await supabase
      .from("customers")
      .select("id, user_id")
      .eq("email", input.email.trim())
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();
    if (byEmail.data && byEmail.data.user_id === null) {
      return adoptRow(byEmail.data.id, userId, input);
    }
  }

  // 4. New customer.
  const { data: created, error: createErr } = await supabase
    .from("customers")
    .insert({
      full_name: input.full_name,
      phone: input.phoneKey,
      email: input.email?.trim() ? input.email.trim() : null,
      address: input.address?.trim() ? input.address.trim() : null,
      user_id: userId,
    })
    .select("id")
    .single();
  if (createErr) throw new Error("Could not save your profile. Please try again.");
  return created.id;
}

/** Claims an unclaimed row for `userId`, backfilling contact details. */
async function adoptRow(
  id: string,
  userId: string,
  input: CustomerProfileInput
): Promise<string> {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("customers")
    .update({
      user_id: userId,
      full_name: input.full_name,
      phone: input.phoneKey,
      email: input.email?.trim() ? input.email.trim() : null,
      address: input.address?.trim() ? input.address.trim() : null,
    })
    .eq("id", id)
    .select("id")
    .single();
  if (error) throw new Error("Could not link your past orders. Please try again.");
  return data.id;
}
