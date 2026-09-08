"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, type AccountLoginState } from "@/lib/actions/account";

/** Customer sign-in (email + password). */
export function LoginForm({ next = "/account" }: { next?: string }) {
  const [state, formAction, pending] = useActionState<
    AccountLoginState,
    FormData
  >(loginAction, {});

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {state?.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="email" className="field-label">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          className="field"
          defaultValue={state?.email ?? ""}
        />
      </div>
      <div>
        <label htmlFor="password" className="field-label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="field"
        />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Signing in…" : "Sign in"}
      </button>
      <p className="text-center text-sm text-slate-500">
        New here?{" "}
        <Link href={`/account/signup${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-blue-700 hover:text-blue-800">
          Create an account
        </Link>
      </p>
    </form>
  );
}
