import type { Metadata } from "next";
import { site } from "@/lib/site";
import { PageHero } from "@/components/PageHero";
import { ContactForm } from "@/components/ContactForm";

export const metadata: Metadata = {
  title: "Contact",
  description: "Get in touch with Sntino Cleaners.",
};

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Get in touch"
        title="Contact us"
        subtitle="Questions, quotes or special requests — we&apos;d love to hear from you."
      />

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-2">
            <a
              href={site.contact.phoneHref}
              className="block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-blue-300 hover:shadow-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Call us</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{site.contact.phone}</p>
              <p className="text-sm text-slate-500">Speak to a real person during opening hours.</p>
            </a>

            <a
              href={`mailto:${site.contact.email}`}
              className="block rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-blue-300 hover:shadow-sm"
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Email us</p>
              <p className="mt-1 text-lg font-bold text-slate-900">{site.contact.email}</p>
              <p className="text-sm text-slate-500">We reply within one business day.</p>
            </a>

            <div className="rounded-2xl border border-slate-200 bg-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Visit us</p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {site.contact.address}
              </p>
              <p className="text-sm text-slate-500">{site.contact.city}</p>
              <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm">
                {site.hours.map((h) => (
                  <li key={h.days} className="flex justify-between gap-4 text-slate-600">
                    <span>{h.days}</span>
                    <span className="text-slate-500">{h.time}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
              <h2 className="text-xl font-bold text-slate-900">Send a message</h2>
              <p className="mt-1 text-sm text-slate-500">
                Prefer typing? Fill this out and it opens in your email app.
              </p>
              <div className="mt-6">
                <ContactForm />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
