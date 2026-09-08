import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAccountUser } from "@/lib/require-customer";
import { isSupabaseConfigured } from "@/lib/env";
import { SignupForm } from "@/components/account/SignupForm";

export const metadata: Metadata = {
  title: "Create an account",
  robots: { index: false },
};

function safeNext(raw: string | string[] | undefined): string {
  const v = typeof raw === "string" ? raw : "";
  return v.startsWith("/") && !v.startsWith("//") ? v : "/account";
}

export default async function AccountSignupPage({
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
        <h1 className="text-xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-1 text-sm text-slate-500">
          Book pickups and follow each order from received to delivered on your
          own dashboard.
        </p>

        {!isSupabaseConfigured() && (
          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            The database isn&apos;t connected yet. Add your Supabase keys to
            .env.local — see the README.
          </div>
        )}

        <div className="mt-6">
          <SignupForm next={next} />
        </div>
      </div>
      <p className="mt-6 text-center text-sm text-slate-500">
        Already a customer?{" "}
        <Link href="/account/login" className="font-semibold text-blue-700 hover:text-blue-800">
          Sign in
        </Link>
      </p>
    </div>
  );
}
