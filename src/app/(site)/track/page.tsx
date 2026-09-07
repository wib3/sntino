import type { Metadata } from "next";
import { PageHero } from "@/components/PageHero";
import { TrackForm } from "@/components/TrackForm";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your dry cleaning order.",
};

export default function TrackPage() {
  const configured = isSupabaseConfigured();
  return (
    <>
      <PageHero
        eyebrow="Order tracking"
        title="Track your order"
        subtitle="Enter the order number from your confirmation along with the phone number you booked with to see the latest status."
      />

      <section className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <TrackForm configured={configured} />
      </section>
    </>
  );
}
