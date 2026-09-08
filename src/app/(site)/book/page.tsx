import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getPublicServicesSafe } from "@/lib/queries";
import { getAccountSession } from "@/lib/require-customer";
import { prettyPhone } from "@/lib/format";
import { PageHero } from "@/components/PageHero";
import { BookingForm } from "@/components/BookingForm";

export const metadata: Metadata = {
  title: "Book a pickup",
  description: "Schedule a dry cleaning or laundry pickup online.",
};

export default async function BookPage() {
  // Booking requires a signed-in customer (no guest checkout). Guests are sent
  // to sign in first and returned here afterwards.
  const session = await getAccountSession();
  if (!session?.user) redirect("/account/login?next=/book");

  const { services, live } = await getPublicServicesSafe();

  // Prefill the form with the customer's saved profile (may be null on their
  // very first booking, before a `customers` row exists).
  const customer = session.customer;
  const defaults = customer
    ? {
        full_name: customer.full_name,
        phone: prettyPhone(customer.phone),
        email: customer.email ?? "",
        address: customer.address ?? "",
      }
    : null;

  return (
    <>
      <PageHero
        eyebrow="Online booking"
        title="Book a pickup"
        subtitle="Tell us what needs cleaning and pick a time. We&apos;ll confirm and show you exactly where your order is as it moves through the shop."
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <BookingForm services={services} live={live} defaults={defaults} />
      </section>
    </>
  );
}
