import type { OrderStatus } from "./types";

export const FLOW: readonly OrderStatus[] = [
  "received",
  "cleaning",
  "ready",
  "delivered",
];

export const STATUS_LABEL: Record<OrderStatus, string> = {
  received: "Received",
  cleaning: "Cleaning",
  ready: "Ready for pickup",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export const STATUS_COLOR: Record<OrderStatus, string> = {
  received: "bg-sky-100 text-sky-800 ring-sky-200",
  cleaning: "bg-blue-100 text-blue-800 ring-blue-200",
  ready: "bg-emerald-100 text-emerald-800 ring-emerald-200",
  delivered: "bg-slate-200 text-slate-700 ring-slate-300",
  cancelled: "bg-rose-100 text-rose-700 ring-rose-200",
};

/** The next step in the happy path, or null if the order can't advance. */
export function nextStatus(status: OrderStatus): OrderStatus | null {
  const i = FLOW.indexOf(status);
  if (status === "cancelled" || status === "delivered") return null;
  if (i >= 0 && i < FLOW.length - 1) return FLOW[i + 1];
  return null;
}

/** Returns all statuses in display order. */
export function orderedStatuses(): OrderStatus[] {
  return [...FLOW, "cancelled"];
}
