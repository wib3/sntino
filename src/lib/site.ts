/**
 * Business-wide configuration. Change the brand name / contact details here
 * once and they update across the whole site (nav, footer, metadata, pages).
 */
export const site = {
  name: "Sntino Cleaners",
  tagline: "Dry cleaning & laundry you can trust.",
  description:
    "Sntino Cleaners is a family-owned dry cleaner offering wash & fold, " +
    "dry cleaning, and expert garment care with pickup and delivery.",
  currency: "USD",
  locale: "en-US",
  /** IANA zone the shop runs on. Decides what "today" means for admin stats,
   * so the count doesn't follow whichever timezone the database happens to be
   * configured with. */
  timezone: "America/Chicago",

  contact: {
    phone: "(555) 014-7886",
    phoneHref: "tel:+15550147886",
    email: "hello@sntinocleaners.com",
    address: "1240 Main Street, Suite 3",
    city: "Springfield",
  },

  hours: [
    { days: "Mon – Fri", time: "7:00 AM – 7:00 PM" },
    { days: "Saturday", time: "8:00 AM – 5:00 PM" },
    { days: "Sunday", time: "Closed" },
  ],

  /** Pickup windows offered on the booking form. */
  pickupWindows: [
    "Morning (9:00 – 11:00 AM)",
    "Midday (11:00 AM – 2:00 PM)",
    "Afternoon (2:00 – 5:00 PM)",
    "Evening (5:00 – 7:00 PM)",
  ],

  /** Lead times the storefront promises (shown on the booking page). */
  turnaroundNote:
    "Most garments are ready within 3–4 business days. Wash & fold is ready in 48 hours.",
} as const;

/**
 * Fallback price list rendered when the database isn't connected yet (i.e. the
 * Supabase keys in .env.local are still placeholders). Once keys are set, the
 * live `services` table drives Services/Pricing. Kept in sync by the migration
 * seed so both views look the same.
 */
export const defaultServices = [
  { name: "Wash & Fold (per lb)", description: "Machine wash, dry and neatly folded laundry.", unit_price: 1.75, unit: "lb" },
  { name: "Shirt Laundering", description: "Laundered and pressed dress shirt on a hanger.", unit_price: 3.25, unit: "shirt" },
  { name: "Suit (2-piece)", description: "Dry cleaned and pressed with spot treatment.", unit_price: 14.0, unit: "suit" },
  { name: "Dress / Gown", description: "Gentle dry cleaning for delicate dresses and gowns.", unit_price: 16.0, unit: "item" },
  { name: "Comforter / Duvet", description: "Large-capacity cleaning for bedding.", unit_price: 22.0, unit: "item" },
  { name: "Coat / Jacket", description: "Dry cleaning for coats, blazers and jackets.", unit_price: 13.5, unit: "item" },
  { name: "Pants / Trousers", description: "Pressed trousers or casual pants.", unit_price: 7.0, unit: "pair" },
  { name: "Alterations", description: "Hemming, tailoring and repairs (quote at drop-off).", unit_price: 10.0, unit: "item" },
] as const;
