import type { Metadata } from "next";
import { getPublicServicesSafe } from "@/lib/queries";
import { PageHero } from "@/components/PageHero";
import { BookingForm } from "@/components/BookingForm";

export const metadata: Metadata = {
  title: "Book a pickup",
  description: "Schedule a dry cleaning or laundry pickup online.",
};

export default async function BookPage() {
  const { services, live } = await getPublicServicesSafe();

  return (
    <>
      <PageHero
        eyebrow="Online booking"
        title="Book a pickup"
        subtitle="Tell us what needs cleaning and pick a time. We&apos;ll confirm and show you exactly where your order is as it moves through the shop."
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <BookingForm services={services} live={live} />
      </section>
    </>
  );
}
