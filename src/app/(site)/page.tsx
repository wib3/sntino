import Link from "next/link";
import { site } from "@/lib/site";
import { getPublicServicesSafe } from "@/lib/queries";
import { ServiceCard } from "@/components/ServiceCard";

const TRUST = [
  "Licensed & insured",
  "Eco-friendly solvents",
  "Same-week turnaround",
  "Free pickup & delivery on orders over $25",
];

const STEPS = [
  {
    n: "1",
    title: "Book a pickup",
    body: "Tell us what needs cleaning and choose a time window. Takes under two minutes.",
  },
  {
    n: "2",
    title: "We clean & press",
    body: "Our team treats every garment with care — spot cleaning, pressing and quality checks.",
  },
  {
    n: "3",
    title: "Track & collect",
    body: "Watch your order move from received to ready on your account dashboard, then collect when we say it's ready.",
  },
];

const REASONS = [
  {
    title: "Care for your clothes",
    body: "Gentle, eco-friendly processes and experienced hands protect delicate fabrics.",
  },
  {
    title: "Transparent status",
    body: "Track each order from received to delivered — no mystery, no guessing.",
  },
  {
    title: "Local & friendly",
    body: "Family-owned, with a real person on the phone when you need us.",
  },
];

export default async function HomePage() {
  const { services } = await getPublicServicesSafe();

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-sky-50 via-white to-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-800">
              <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
              Now scheduling pickup &amp; delivery
            </p>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-slate-900 sm:text-5xl">
              Your clothes, <span className="text-blue-700">clean &amp; ready</span>{" "}
              when you are.
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-600">
              {site.name} is dry cleaning and laundry without the hassle. Book a
              pickup online, watch your order move through our shop, and collect
              garments that look brand new.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/book" className="btn btn-primary">
                Book a pickup
              </Link>
              <Link href="/pricing" className="btn btn-secondary">
                See pricing
              </Link>
            </div>
            <p className="mt-6 text-sm text-slate-500">
              {site.turnaroundNote}
            </p>
          </div>

          {/* Trust / status preview card */}
          <div className="relative">
            <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-xl shadow-blue-900/5">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Order</p>
                <span className="chip bg-blue-50 text-blue-700 ring-blue-200">
                  SNT-2026-0007 · Received
                </span>
              </div>
              <ul className="mt-5 space-y-4">
                {[
                  { s: "Received", done: true },
                  { s: "Cleaning", done: true },
                  { s: "Ready for pickup", done: false },
                  { s: "Delivered", done: false },
                ].map((step, i) => (
                  <li key={step.s} className="flex items-center gap-3">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                        step.done
                          ? "bg-blue-600 text-white"
                          : "border-2 border-slate-200 text-slate-400"
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span
                      className={`text-sm font-medium ${
                        step.done ? "text-slate-900" : "text-slate-400"
                      }`}
                    >
                      {step.s}
                    </span>
                    {i === 1 && (
                      <span className="ml-auto text-xs font-medium text-emerald-600">
                        · 2 days ago
                      </span>
                    )}
                  </li>
                ))}
              </ul>
              <div className="mt-6 rounded-xl bg-slate-50 p-4 text-xs leading-relaxed text-slate-500">
                <span className="font-semibold text-slate-700">Pickup:</span>{" "}
                Wed, Sep 9 · Afternoon (2 – 5 PM) · 3 garments
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Trust strip */}
      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-8 gap-y-3 px-4 py-5 text-sm font-medium text-slate-600 sm:px-6">
          {TRUST.map((t) => (
            <span key={t} className="inline-flex items-center gap-2">
              <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4 text-blue-600" aria-hidden="true">
                <path
                  fillRule="evenodd"
                  d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0l-3.5-3.5a1 1 0 1 1 1.4-1.4l2.8 2.79 6.8-6.8a1 1 0 0 1 1.4 0Z"
                  clipRule="evenodd"
                />
              </svg>
              {t}
            </span>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-center text-3xl font-bold tracking-tight text-slate-900">
          How it works
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-center text-slate-600">
          From your closet back to your hands — in three easy steps.
        </p>
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.n}
              className="rounded-2xl border border-slate-200 bg-white p-7 text-center shadow-sm"
            >
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-lg font-bold text-white">
                {step.n}
              </span>
              <h3 className="mt-5 text-lg font-semibold text-slate-900">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Popular services */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-3xl font-bold tracking-tight text-slate-900">
                Popular services
              </h2>
              <p className="mt-2 text-slate-600">
                A few of the everyday services we handle with care.
              </p>
            </div>
            <Link href="/services" className="btn btn-secondary">
              All services
            </Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {services.slice(0, 4).map((s) => (
              <ServiceCard key={s.id} service={s} />
            ))}
          </div>
        </div>
      </section>

      {/* Why choose us */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <h2 className="text-3xl font-bold tracking-tight text-slate-900">
          Why choose {site.name}?
        </h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {REASONS.map((r) => (
            <div key={r.title}>
              <h3 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                {r.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{r.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
        <div className="overflow-hidden rounded-3xl bg-blue-700 px-8 py-14 text-center text-white shadow-xl">
          <h2 className="text-3xl font-bold tracking-tight">
            Ready for fresher clothes?
          </h2>
          <p className="mx-auto mt-3 max-w-lg text-blue-100">
            Schedule a pickup in under two minutes. We&apos;ll handle the rest.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/book"
              className="inline-flex items-center rounded-lg bg-white px-6 py-3 text-sm font-semibold text-blue-700 shadow-sm transition hover:bg-blue-50"
            >
              Schedule a pickup
            </Link>
            <Link
              href="/account"
              className="inline-flex items-center rounded-lg border border-blue-300 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-600"
            >
              My orders
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
