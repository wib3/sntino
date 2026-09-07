import type { Metadata } from "next";
import Link from "next/link";
import { getPublicServicesSafe } from "@/lib/queries";
import { formatMoney } from "@/lib/format";
import { PageHero } from "@/components/PageHero";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Transparent dry cleaning and laundry price list.",
};

export default async function PricingPage() {
  const { services, live } = await getPublicServicesSafe();

  return (
    <>
      <PageHero
        eyebrow="Transparent pricing"
        title="Pricing"
        subtitle="Clear, upfront prices — the amount you book is the amount you pay."
      />

      <section className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        {!live && (
          <p className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
            Showing our standard menu. Live prices load from the database once
            your Supabase keys are set (see README).
          </p>
        )}

        <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th scope="col" className="px-6 py-3.5 font-semibold">
                  Service
                </th>
                <th scope="col" className="hidden px-6 py-3.5 font-semibold sm:table-cell">
                  Unit
                </th>
                <th scope="col" className="px-6 py-3.5 text-right font-semibold">
                  Price
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {services.map((s) => (
                <tr key={s.id} className="transition hover:bg-slate-50/70">
                  <td className="px-6 py-4">
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    {s.description && (
                      <p className="mt-0.5 text-slate-500">{s.description}</p>
                    )}
                  </td>
                  <td className="hidden px-6 py-4 text-slate-500 sm:table-cell">
                    per {s.unit}
                  </td>
                  <td className="px-6 py-4 text-right font-bold text-slate-900">
                    {formatMoney(s.price)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-8 space-y-3 rounded-2xl bg-slate-50 p-6 text-sm leading-relaxed text-slate-600">
          <p>
            <span className="font-semibold text-slate-800">Good to know:</span>{" "}
            Your booking form shows a live estimate based on the garments you add.
            Alterations and repairs are quoted at drop-off.
          </p>
          <p>
            Free pickup &amp; delivery on orders over $25. Ready for fresher
            clothes?
          </p>
        </div>

        <div className="mt-10 text-center">
          <Link href="/book" className="btn btn-primary">
            Get an instant estimate
          </Link>
        </div>
      </section>
    </>
  );
}
