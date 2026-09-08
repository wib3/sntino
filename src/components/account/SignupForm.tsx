"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signupAction, type AccountSignupState } from "@/lib/actions/account";

/**
 * Customer sign-up. Creating an account with the same phone (or email) you've
 * booked with before pulls those past orders into your new account.
 */
export function SignupForm({ next = "/account" }: { next?: string }) {
  const [state, formAction, pending] = useActionState<
    AccountSignupState,
    FormData
  >(signupAction, {});

  return (
    <form action={formAction} className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {state?.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="full_name" className="field-label">
          Full name
        </label>
        <input
          id="full_name"
          name="full_name"
          required
          autoComplete="name"
          className="field"
          defaultValue={state?.full_name ?? ""}
        />
      </div>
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
        <label htmlFor="phone" className="field-label">
          Phone number
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          required
          autoComplete="tel"
          className="field"
          placeholder="(555) 014-7886"
          defaultValue={state?.phone ?? ""}
        />
        <p className="mt-1.5 text-xs text-slate-500">
          Use the phone you&apos;ve booked with before to keep those orders.
        </p>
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
          minLength={8}
          autoComplete="new-password"
          className="field"
          placeholder="At least 8 characters"
        />
      </div>
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? "Creating account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link
          href={`/account/login${next !== "/account" ? `?next=${encodeURIComponent(next)}` : ""}`}
          className="font-semibold text-blue-700 hover:text-blue-800"
        >
          Sign in
        </Link>
      </p>
    </form>
  );
}
