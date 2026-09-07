import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/env";

/**
 * Server Supabase client bound to the visitor's cookie session (anon key +
 * auth cookie). Use this on admin routes/actions so queries run under RLS:
 * authenticated admins get access, everyone else gets nothing.
 */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component — cookies can't be written there.
          // Safe to ignore: middleware.refreshSession() handles it.
        }
      },
    },
  });
}
