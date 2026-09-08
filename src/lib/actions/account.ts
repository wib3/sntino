"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminClient } from "@/lib/supabase/admin";
import { adoptOrCreateCustomer } from "@/lib/customer";
import { isSupabaseConfigured } from "@/lib/env";
import { accountSchema, firstIssueMessage, normalizePhone } from "@/lib/validators";

const NOT_CONFIGURED =
  "The database isn't connected yet. Add your Supabase keys to .env.local (see the README).";

/** Only ever redirect to an internal path (prevents open redirects). */
function safeNext(raw: FormDataEntryValue | string | null): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/account";
}

/* ------------------------------ Sign up ------------------------------ */

export type AccountSignupState = {
  error?: string;
  full_name?: string;
  email?: string;
  phone?: string;
};

/**
 * Creates a customer account (email + password), adopts any past guest orders
 * whose phone/email match, and signs the session in.
 *
 * The auth user is created through the service-role client with
 * `email_confirm: true` (same pattern as scripts/create-admin.mjs), so sign-up
 * works before an email provider (Resend) is configured. The secret key never
 * leaves the server.
 */
export async function signupAction(
  _prev: AccountSignupState,
  formData: FormData
): Promise<AccountSignupState> {
  const full_name = String(formData.get("full_name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = formData.get("next");

  if (!isSupabaseConfigured()) {
    return { error: NOT_CONFIGURED, full_name, email, phone };
  }

  const parsed = accountSchema.safeParse({ full_name, email, phone, password });
  if (!parsed.success) {
    return { error: firstIssueMessage(parsed.error), full_name, email, phone };
  }

  const service = getAdminClient();
  const { data, error } = await service.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (error) {
    if (error.status === 409 || /already registered/i.test(error.message)) {
      return {
        error: "An account with that email already exists — sign in instead.",
        full_name,
        email,
        phone,
      };
    }
    return {
      error: "We couldn't create your account. Please try again.",
      full_name,
      email,
      phone,
    };
  }
  const userId = data.user?.id;
  if (!userId) {
    return { error: "We couldn't create your account. Please try again.", full_name, email, phone };
  }

  // Link past guest orders (by phone, then email) or create the profile row.
  try {
    await adoptOrCreateCustomer(userId, {
      full_name,
      phoneKey: normalizePhone(phone),
      email,
    });
  } catch (err) {
    console.error("[signup] could not link customer:", err);
    return {
      error: "We created your login but couldn't link your details yet. Please sign in and book a pickup.",
      full_name,
      email,
      phone,
    };
  }

  // Establish the cookie session for the rest of this request.
  const supabase = await createClient();
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email,
    password,
  });
  if (signInErr) {
    return {
      error: "Account created — please sign in below to continue.",
      full_name,
      email,
      phone,
    };
  }

  redirect(safeNext(next));
}

/* ------------------------------- Log in ------------------------------- */

export type AccountLoginState = { error?: string; email?: string };

export async function loginAction(
  _prev: AccountLoginState,
  formData: FormData
): Promise<AccountLoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = formData.get("next");

  if (!isSupabaseConfigured()) {
    return { error: NOT_CONFIGURED, email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Incorrect email or password.", email };
  }

  redirect(safeNext(next));
}

/* ------------------------------ Sign out ------------------------------ */

export async function signOutAccountAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
