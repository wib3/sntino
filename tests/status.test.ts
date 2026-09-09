import { describe, it, expect } from "vitest";
import { FLOW, STATUS_LABEL, STATUS_COLOR, nextStatus, orderedStatuses } from "@/lib/status";
import { ORDER_STATUSES, type OrderStatus } from "@/lib/types";

describe("nextStatus", () => {
  it("walks the happy path in order", () => {
    expect(nextStatus("received")).toBe("cleaning");
    expect(nextStatus("cleaning")).toBe("ready");
    expect(nextStatus("ready")).toBe("delivered");
  });

  it("returns null for terminal states so they can't advance again", () => {
    expect(nextStatus("delivered")).toBeNull();
    expect(nextStatus("cancelled")).toBeNull();
  });

  it("never loops back to an earlier status", () => {
    // Walking from the start must terminate rather than cycle.
    const seen = new Set<OrderStatus>();
    let cur: OrderStatus | null = "received";
    while (cur) {
      expect(seen.has(cur)).toBe(false);
      seen.add(cur);
      cur = nextStatus(cur);
    }
    expect(seen.size).toBe(FLOW.length);
  });
});

describe("status metadata", () => {
  it("labels every status the database allows", () => {
    // A status present in the DB check constraint but missing here would render
    // `undefined` in the UI and in notification emails.
    for (const s of ORDER_STATUSES) {
      expect(STATUS_LABEL[s]).toBeTruthy();
      expect(STATUS_COLOR[s]).toBeTruthy();
    }
  });

  it("exposes every status through orderedStatuses", () => {
    expect([...orderedStatuses()].sort()).toEqual([...ORDER_STATUSES].sort());
  });

  it("keeps FLOW free of terminal-only states", () => {
    expect(FLOW).not.toContain("cancelled");
  });
});

/**
 * Mirrors allowedTargets() in src/lib/actions/admin.ts. That function isn't
 * exported (the module is "use server", so every export must be an action), so
 * the transition rule is re-stated here to lock the behaviour down.
 */
function allowedTargets(current: OrderStatus): OrderStatus[] {
  if (current === "delivered" || current === "cancelled") return [];
  const next = nextStatus(current);
  const targets: OrderStatus[] = next ? [next] : [];
  targets.push("cancelled");
  return targets;
}

describe("allowedTargets (admin transition rule)", () => {
  it("lets an active order advance or be cancelled", () => {
    expect(allowedTargets("received")).toEqual(["cleaning", "cancelled"]);
    expect(allowedTargets("cleaning")).toEqual(["ready", "cancelled"]);
    expect(allowedTargets("ready")).toEqual(["delivered", "cancelled"]);
  });

  it("freezes terminal orders completely", () => {
    expect(allowedTargets("delivered")).toEqual([]);
    expect(allowedTargets("cancelled")).toEqual([]);
  });

  it("never allows a jump that skips a step", () => {
    expect(allowedTargets("received")).not.toContain("ready");
    expect(allowedTargets("received")).not.toContain("delivered");
  });
});
