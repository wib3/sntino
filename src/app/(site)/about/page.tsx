import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = {
  title: "About us",
  description: "The story behind Sntino Cleaners.",
};

const VALUES = [
  {
    title: "Care first",
    body: "Every garment is inspected, tagged and handled by people who treat it like their own.",
  },
  {
    title: "Clean, honestly",
    body: "Eco-friendly solvents and transparent pricing — no surprises on the bill.",
  },
  {
    title: "On your schedule",
    body: "Online booking, flexible pickup windows and status updates at every step.",
  },
];

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="Our story"
        title="About us"
        subtitle={`${site.name} is a family-owned dry cleaner built around one idea: getting your clothes clean should be effortless.`}
      />

      <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
        <div className="space-y-5 text-base leading-relaxed text-slate-700">
          <p>
            What started as a single counter in {site.contact.city} has grown
            into the neighborhood&apos;s go-to for wash &amp; fold, dry cleaning
            and expert alterations. We still do the work ourselves, in our own
            shop — because the people who know your clothes best are the ones
            who actually clean them.
          </p>
          <p>
            Over the years we&apos;ve learned that most people don&apos;t want to
            think about dry cleaning at all. They want it to just… happen. So we
            built a simpler way: book a pickup online, follow your order through
            the shop in real time, and collect garments that look brand new.
          </p>
          <p>
            Whether it&apos;s a weekly wash-and-fold bag or a wedding gown,
            we&apos;ll take care of it — and you&apos;ll always know exactly where
            it is.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-3">
          {VALUES.map((v) => (
            <div key={v.title} className="rounded-2xl border border-slate-200 p-6">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-100 text-blue-700">
                <svg viewBox="0 0 20 20" fill="currentColor" className="h-5 w-5" aria-hidden="true">
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm1-12a1 1 0 1 0-2 0v4a1 1 0 0 0 .29.7l2.5 2.5a1 1 0 0 0 1.42-1.42L11 9.59V6Z"
                    clipRule="evenodd"
                  />
                </svg>
              </span>
              <h3 className="mt-4 font-semibold text-slate-900">{v.title}</h3>
              <p className="mt-1.5 text-sm text-slate-600">{v.body}</p>
            </div>
          ))}
        </div>

        <div className="mt-12 rounded-2xl bg-blue-700 p-8 text-center text-white">
          <h2 className="text-2xl font-bold">Come say hello.</h2>
          <p className="mt-2 text-blue-100">
            We&apos;re at {site.contact.address}, {site.contact.city}.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/book"
              className="inline-flex items-center rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-blue-700 hover:bg-blue-50"
            >
              Book a pickup
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center rounded-lg border border-blue-300 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-600"
            >
              Contact us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
