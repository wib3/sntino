import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { env, isSupabaseConfigured } from "@/lib/env";

/**
 * Middleware keeps the Supabase auth session cookie fresh and redirects
 * unauthenticated visitors away from /admin and /account. DB-level membership
 * (staff in `admins`, customers via `customers.user_id`) is checked server-side
 * in lib/require-admin.ts / lib/require-customer.ts (middleware can't reach
 * Postgres reliably). Admin and customer areas share one Supabase Auth pool.
 */
const ADMIN_LOGIN = "/admin/login";
const ACCOUNT_OPEN = ["/account/login", "/account/signup"];

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  if (isSupabaseConfigured()) {
    const supabase = createServerClient(
      env.supabaseUrl,
      env.supabaseAnonKey,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            supabaseResponse = NextResponse.next({ request });
            cookiesToSet.forEach(({ name, value, options }) =>
              supabaseResponse.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const {
      data: { user },
    } = await supabase.auth.getUser();

    const path = request.nextUrl.pathname;
    const next = (dest: string) => {
      const url = request.nextUrl.clone();
      url.pathname = dest;
      url.searchParams.set("next", path);
      return NextResponse.redirect(url);
    };

    if (path.startsWith("/admin") && path !== ADMIN_LOGIN && !user) {
      return next(ADMIN_LOGIN);
    }

    if (
      path.startsWith("/account") &&
      !ACCOUNT_OPEN.some((p) => path === p || path.startsWith(p + "/")) &&
      !user
    ) {
      return next("/account/login");
    }
  }

  return supabaseResponse;
}

export default updateSession;

export const config = {
  matcher: ["/admin/:path*", "/account/:path*"],
};
