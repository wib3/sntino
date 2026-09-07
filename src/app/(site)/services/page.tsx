import type { Metadata } from "next";
import Link from "next/link";
import { getPublicServicesSafe } from "@/lib/queries";
import { PageHero } from "@/components/PageHero";
import { ServiceCard } from "@/components/ServiceCard";

export const metadata: Metadata = {
  title: "Services",
  description: "Dry cleaning, wash & fold, and garment care services.",
};

export default async function ServicesPage() {
  const { services } = await getPublicServicesSafe();

  return (
    <>
      <PageHero
        eyebrow="What we do"
        title="Services"
        subtitle="From everyday wash & fold to delicate gowns — handled with the care your clothes deserve."
      />
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <ServiceCard key={s.id} service={s} />
          ))}
        </div>

        <div className="mt-14 flex flex-col items-center justify-between gap-4 rounded-2xl bg-slate-50 p-8 text-center sm:flex-row sm:text-left">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Don&apos;t see what you need?
            </h2>
            <p className="mt-1 text-slate-600">
              We handle most fabrics and special requests — ask us for a quote.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link href="/book" className="btn btn-primary">
              Book a pickup
            </Link>
            <Link href="/contact" className="btn btn-secondary">
              Contact us
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
