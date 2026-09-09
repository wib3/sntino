import { describe, it, expect } from "vitest";
import { formatMoney, prettyPhone, todayISO } from "@/lib/format";

describe("formatMoney", () => {
  it("formats numbers and numeric strings the same way", () => {
    // PostgREST returns numeric columns as either, depending on scale.
    expect(formatMoney(14)).toBe("$14.00");
    expect(formatMoney("14.00")).toBe("$14.00");
  });

  it("falls back to zero for null, undefined and unparseable input", () => {
    expect(formatMoney(null)).toBe("$0.00");
    expect(formatMoney(undefined)).toBe("$0.00");
    expect(formatMoney("not a number")).toBe("$0.00");
  });

  it("rounds to two decimal places", () => {
    expect(formatMoney(1.755)).toBe("$1.76");
  });
});

describe("prettyPhone", () => {
  it("formats a 10-digit number", () => {
    expect(prettyPhone("5550147886")).toBe("(555) 014-7886");
  });

  it("formats an 11-digit number with a country code", () => {
    expect(prettyPhone("15550147886")).toBe("+1 (555) 014-7886");
  });

  it("normalises already-formatted input rather than mangling it", () => {
    expect(prettyPhone("(555) 014-7886")).toBe("(555) 014-7886");
  });

  it("returns the original for lengths it doesn't recognise", () => {
    expect(prettyPhone("12345")).toBe("12345");
  });

  it("shows a dash for missing values", () => {
    expect(prettyPhone(null)).toBe("—");
    expect(prettyPhone(undefined)).toBe("—");
  });
});

describe("todayISO", () => {
  it("returns a YYYY-MM-DD date usable as a date input min", () => {
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
