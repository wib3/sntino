import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/require-admin";
import { isSupabaseConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Staff sign in",
  robots: { index: false },
};

export default async function AdminLoginPage() {
  // Already an admin? Straight through.
  if (await getAdminSession()) redirect("/admin");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <h1 className="text-xl font-bold text-slate-900">{site.name} staff</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in to manage orders and pricing.
          </p>

          {!isSupabaseConfigured() && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              The database isn&apos;t connected yet. Add your Supabase keys to
              .env.local and create an admin account — see the README.
            </div>
          )}

          <div className="mt-6">
            <LoginForm />
          </div>
        </div>
        <Link
          href="/"
          className="mt-6 block text-center text-sm font-medium text-slate-500 hover:text-slate-700"
        >
          ← Back to the site
        </Link>
      </div>
    </div>
  );
}
