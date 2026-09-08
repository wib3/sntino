import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccountUser } from "@/lib/require-customer";
import { isSupabaseConfigured } from "@/lib/env";
import { site } from "@/lib/site";
import { LoginForm } from "@/components/account/LoginForm";

export const metadata: Metadata = {
  title: "Customer sign in",
  robots: { index: false },
};

function safeNext(raw: string | string[] | undefined): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/account";
}

export default async function AccountLoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const next = safeNext(sp.next);

  // Already signed in? Straight through to the destination.
  if (await getAccountUser()) redirect(next);

  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-xl font-bold text-slate-900">Welcome back</h1>
        <p className="mt-1 text-sm text-slate-500">
          Sign in to {site.name} to book pickups and follow your orders.
        </p>

        {!isSupabaseConfigured() && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            The database isn&apos;t connected yet. Add your Supabase keys to
            .env.local — see the README.
          </div>
        )}

        <div className="mt-6">
          <LoginForm next={next} />
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-slate-500">
        Booking a pickup? You&apos;ll need an account —{" "}
        <Link href="/account/signup" className="font-semibold text-blue-700 hover:text-blue-800">
          create one free
        </Link>
      </p>
    </div>
  );
}
