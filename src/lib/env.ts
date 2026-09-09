/**
 * Central access to environment variables.
 *
 * Public Supabase keys (NEXT_PUBLIC_*) are safe to ship to the browser.
 * SUPABASE_SERVICE_ROLE_KEY and RESEND_API_KEY are server-only secrets and must
 * never be read from client components.
 */

const PLACEHOLDER = {
  url: "https://your-project-ref.supabase.co",
  anon: "your-anon-key",
  service: "your-service-role-key",
} as const;

export const env = {
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  notificationsFrom:
    process.env.NOTIFICATIONS_FROM ??
    "Sntino Cleaners <onboarding@resend.dev>",
  /** Public base URL, used to build absolute links in outbound email. */
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    ""
  ),
};

/** True once real (non-placeholder) Supabase credentials are present. */
export function isSupabaseConfigured(): boolean {
  return (
    env.supabaseUrl !== "" &&
    env.supabaseAnonKey !== "" &&
    env.supabaseServiceRoleKey !== "" &&
    env.supabaseUrl !== PLACEHOLDER.url &&
    !env.supabaseAnonKey.startsWith("your-") &&
    !env.supabaseServiceRoleKey.startsWith("your-")
  );
}

/** Throws a helpful error when Supabase keys are still placeholders. */
export function requireSupabase(): void {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase is not configured yet. Copy .env.example to .env.local and " +
        "fill in your real project keys — see the README for steps."
    );
  }
}
