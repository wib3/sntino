import { describe, it, expect } from "vitest";
import {
  normalizePhone,
  bookingSchema,
  accountSchema,
  firstIssueMessage,
} from "@/lib/validators";

describe("normalizePhone", () => {
  it("strips formatting so stored phones compare reliably", () => {
    expect(normalizePhone("(555) 014-7886")).toBe("5550147886");
    expect(normalizePhone("+1 555.014.7886")).toBe("15550147886");
  });

  it("returns an empty string when there are no digits", () => {
    expect(normalizePhone("no digits here")).toBe("");
  });

  it("is idempotent — normalizing twice changes nothing", () => {
    const once = normalizePhone("(555) 014-7886");
    expect(normalizePhone(once)).toBe(once);
  });
});

describe("accountSchema", () => {
  const valid = {
    full_name: "Ada Lovelace",
    email: "ada@example.com",
    phone: "5550147886",
    password: "a-strong-password",
  };

  it("accepts a well-formed sign-up", () => {
    expect(accountSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects a password under 8 characters", () => {
    const r = accountSchema.safeParse({ ...valid, password: "short" });
    expect(r.success).toBe(false);
    if (!r.success) {
      expect(firstIssueMessage(r.error)).toMatch(/at least 8 characters/i);
    }
  });

  it("requires a real email — sign-in depends on it", () => {
    expect(accountSchema.safeParse({ ...valid, email: "not-an-email" }).success).toBe(
      false
    );
  });

  it("rejects a one-character name", () => {
    expect(accountSchema.safeParse({ ...valid, full_name: "A" }).success).toBe(false);
  });

  it("rejects letters in the phone field", () => {
    expect(accountSchema.safeParse({ ...valid, phone: "call-me" }).success).toBe(
      false
    );
  });
});

describe("bookingSchema", () => {
  const valid = {
    full_name: "Ada Lovelace",
    phone: "5550147886",
    email: "ada@example.com",
    address: "1 Main Street",
    pickup_date: "2026-09-10",
    pickup_time_window: "Afternoon (2:00 – 5:00 PM)",
    items: [
      { garment_label: "Dress shirt", service_id: "svc-1", quantity: 2 },
    ],
  };

  it("accepts a complete booking", () => {
    expect(bookingSchema.safeParse(valid).success).toBe(true);
  });

  it("treats a blank email as absent rather than invalid", () => {
    // The booking form submits "" when the field is untouched; the preprocess
    // step must turn that into undefined instead of failing validation.
    const r = bookingSchema.safeParse({ ...valid, email: "" });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.email).toBeUndefined();
  });

  it("requires at least one garment", () => {
    const r = bookingSchema.safeParse({ ...valid, items: [] });
    expect(r.success).toBe(false);
    if (!r.success) expect(firstIssueMessage(r.error)).toMatch(/at least one garment/i);
  });

  it("rejects a zero or negative quantity", () => {
    for (const quantity of [0, -1]) {
      const r = bookingSchema.safeParse({
        ...valid,
        items: [{ ...valid.items[0], quantity }],
      });
      expect(r.success).toBe(false);
    }
  });

  it("rejects a fractional quantity", () => {
    const r = bookingSchema.safeParse({
      ...valid,
      items: [{ ...valid.items[0], quantity: 1.5 }],
    });
    expect(r.success).toBe(false);
  });

  it("caps the garment list so one request can't create unbounded rows", () => {
    const items = Array.from({ length: 31 }, () => valid.items[0]);
    expect(bookingSchema.safeParse({ ...valid, items }).success).toBe(false);
  });

  it("requires a pickup date and a time window", () => {
    expect(bookingSchema.safeParse({ ...valid, pickup_date: "" }).success).toBe(false);
    expect(
      bookingSchema.safeParse({ ...valid, pickup_time_window: "" }).success
    ).toBe(false);
  });

  it("trims surrounding whitespace on free-text fields", () => {
    const r = bookingSchema.safeParse({ ...valid, full_name: "  Ada Lovelace  " });
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.full_name).toBe("Ada Lovelace");
  });
});
