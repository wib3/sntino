"use client";

import { useState, type FormEvent } from "react";
import { site } from "@/lib/site";

/**
 * Contact form that opens the visitor's email client with the message
 * pre-filled. (No mail backend is wired up yet — swap in a form endpoint /
 * Resend later if you want server-delivered mail.)
 */
export function ContactForm() {
  const [sent, setSent] = useState(false);

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get("name") ?? "").trim();
    const from = String(fd.get("email") ?? "").trim();
    const body = String(fd.get("message") ?? "").trim();
    const subject = encodeURIComponent(`${site.name} — message from ${name || "your site"}`);
    const mailto = `mailto:${site.contact.email}?subject=${subject}&body=${encodeURIComponent(
      `${body}\n\n— ${name}\n${from}`
    )}`;
    window.location.href = mailto;
    setSent(true);
  }

  if (sent) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
        <p className="font-semibold text-emerald-800">Your email app should be open.</p>
        <p className="mt-1 text-sm text-emerald-700">
          Thanks for reaching out — we reply within one business day.
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className="field-label">
            Your name
          </label>
          <input id="name" name="name" required className="field" autoComplete="name" />
        </div>
        <div>
          <label htmlFor="email" className="field-label">
            Your email
          </label>
          <input id="email" name="email" type="email" required className="field" autoComplete="email" />
        </div>
      </div>
      <div>
        <label htmlFor="message" className="field-label">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={5}
          className="field resize-y"
          placeholder="How can we help?"
        />
      </div>
      <button type="submit" className="btn btn-primary">
        Send message
      </button>
      <p className="text-xs text-slate-500">
        This opens your email app addressed to {site.contact.email}.
      </p>
    </form>
  );
}
