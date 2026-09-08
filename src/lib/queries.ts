import "server-only";

import { getAdminClient, isDbAvailable } from "@/lib/supabase/admin";
import { defaultServices } from "@/lib/site";
import {
  ORDER_STATUSES,
  type OrderDetail,
  type OrderStatus,
  type OrderStatusHistory,
  type Service,
} from "@/lib/types";

/**
 * Server-only read helpers. Public pages/flows call these through the
 * service-role client (RLS-bypassing, guarded by validation in code); admin
 * flows use the cookie session client under RLS instead.
 */

/** A service as shown/used on public pages. */
export interface PublicService {
  id: string;
  name: string;
  description: string | null;
  price: number;
  unit: string;
}

/** An order_items row straight from PostgREST (before the name join flattens). */
interface RawItem {
  id: string;
  order_id: string;
  service_id: string;
  garment_label: string;
  quantity: number;
  unit_price: number | string;
  created_at: string;
  service?: { name?: string | null } | null;
}

/** Flattens the nested `service: { name }` onto the item as `service_name`. */
function withServiceName(it: RawItem) {
  return { ...it, service_name: it.service?.name ?? null };
}

const toPublic = (s: Service): PublicService => ({
  id: s.id,
  name: s.name,
  description: s.description,
  price: Number(s.base_price),
  unit: s.unit,
});

function fallbackServices() {
  return {
    live: false,
    services: defaultServices.map((s, i) => ({
      id: `__fallback_${i}`,
      name: s.name,
      description: s.description,
      price: s.unit_price,
      unit: s.unit,
    })),
  };
}

/**
 * Active services for Services/Pricing/booking. When Supabase keys are still
 * placeholders this returns the curated default list (live: false) so the site
 * looks complete before the database is wired up.
 */
export async function getPublicServices(): Promise<{
  services: PublicService[];
  live: boolean;
}> {
  if (!isDbAvailable()) return fallbackServices();
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("services")
    .select("*")
    .eq("is_active", true)
    .order("base_price", { ascending: true });
  if (error) throw new Error("Could not load services.");
  return { live: true, services: (data ?? []).map(toPublic) };
}

/** Never-throwing wrapper for pages — falls back to the curated list. */
export async function getPublicServicesSafe(): Promise<{
  services: PublicService[];
  live: boolean;
}> {
  try {
    return await getPublicServices();
  } catch (err) {
    console.warn("[services] fell back to default list:", err);
    return fallbackServices();
  }
}

/** A single active service (for the booking form's line-item pricing). */
export async function getActiveServiceById(id: string): Promise<PublicService | null> {
  if (!isDbAvailable()) return null;
  const supabase = getAdminClient();
  const { data } = await supabase
    .from("services")
    .select("*")
    .eq("id", id)
    .eq("is_active", true)
    .maybeSingle();
  return data ? toPublic(data) : null;
}

/** Full order + items (with service names) + history, for admin detail pages. */
export async function getOrderDetailById(
  supabase: ReturnType<typeof getAdminClient>,
  orderId: string
): Promise<OrderDetail | null> {
  return loadOrderDetail(supabase, orderId);
}

/** A customer's order as shown on their account dashboard (no full detail). */
export interface CustomerOrderRow {
  id: string;
  order_no: string;
  status: OrderStatus;
  pickup_date: string;
  pickup_time_window: string;
  created_at: string;
  items: { quantity: number; unit_price: number | string }[];
}

/**
 * Recent orders for one customer (service role — caller has already verified
 * the session user owns `customerId`). Newest first.
 */
export async function listOrdersForCustomer(
  customerId: string
): Promise<CustomerOrderRow[]> {
  const supabase = getAdminClient();
  const { data, error } = await supabase
    .from("orders")
    .select(
      "id, order_no, status, pickup_date, pickup_time_window, created_at, items:order_items(quantity, unit_price)"
    )
    .eq("customer_id", customerId)
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error("Could not load your orders.");
  return (data ?? []) as CustomerOrderRow[];
}

/**
 * Full order detail for a customer, but only when the order actually belongs
 * to that customer. Ownership is enforced here in code (service role bypasses
 * RLS), so any other order returns null.
 */
export async function getOrderDetailForCustomer(
  orderId: string,
  customerId: string
): Promise<OrderDetail | null> {
  const supabase = getAdminClient();
  const detail = await loadOrderDetail(supabase, orderId);
  if (!detail || detail.customer.id !== customerId) return null;
  return detail;
}

async function loadOrderDetail(
  supabase: ReturnType<typeof getAdminClient>,
  orderId: string
): Promise<OrderDetail | null> {
  const { data: order } = await supabase
    .from("orders")
    .select("*, customer:customers(*)")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) return null;

  const { data: rawItems } = await supabase
    .from("order_items")
    .select("*, service:services(name)")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });
  const { data: history } = await supabase
    .from("order_status_history")
    .select("*")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  const items = (rawItems ?? []).map(withServiceName);

  return { ...order, items, history: (history ?? []) as OrderStatusHistory[] };
}

/* ------------------------------ Admin dashboard ------------------------------ */

/** Recent orders the dashboard cards/table consider. PostgREST caps a response
 * at about this many rows anyway; counts below are reduced from this window. */
const DASHBOARD_WINDOW = 1000;

/** Cap on the whole-table order_no lookup for searches (see deepOrderNoLookup). */
const DEEP_LOOKUP_LIMIT = 100;

/** A customer as embedded on dashboard rows (summary only). */
export interface AdminOrderCustomer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  created_at: string;
}

/** A dashboard row: order + its customer. Items are fetched per page instead. */
export interface AdminOrderRow {
  id: string;
  order_no: string;
  customer_id: string;
  status: OrderStatus;
  pickup_date: string;
  pickup_time_window: string;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
  customer: AdminOrderCustomer;
}

export interface AdminDashboardResult {
  /** Rows narrowed by search + the active status chip, newest first. */
  rows: AdminOrderRow[];
  /** Per-status counts over the search-narrowed pool (stable while a status
   * chip narrows the table below). Includes cancelled. */
  byStatus: Record<OrderStatus, number>;
  /** Orders placed today within the search-narrowed pool. */
  newToday: number;
}

/** Shared select: order columns plus the embedded customer (no items/history). */
const ADMIN_ROW_SELECT = [
  "id, order_no, customer_id, status, pickup_date, pickup_time_window,",
  "special_instructions, created_at, updated_at,",
  "customer:customers(id, full_name, phone, email, address, created_at)",
].join(" ");

/** PostgREST `ilike` treats `%`/`_` literally only when backslash-escaped. */
function escapeLike(s: string): string {
  return s.replace(/[\\%_]/g, (c) => `\\${c}`);
}

function emptyStatusCounts(): Record<OrderStatus, number> {
  return Object.fromEntries(ORDER_STATUSES.map((s) => [s, 0])) as Record<
    OrderStatus,
    number
  >;
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/** Does a dashboard row match the search? Order no / customer name use a
 * case-insensitive substring; phone matches on digits only (rows are stored
 * normalized to digits, so a formatted query still hits). */
function matchesQuery(row: AdminOrderRow, q: string): boolean {
  const needle = q.toLowerCase();
  if (row.order_no.toLowerCase().includes(needle)) return true;
  if (row.customer.full_name.toLowerCase().includes(needle)) return true;
  const digits = q.replace(/\D/g, "");
  return digits.length >= 3 && row.customer.phone.includes(digits);
}

/** Whole-table order_no lookup, newest first — reaches orders older than the
 * recent window so a search by number still finds them. */
async function deepOrderNoLookup(
  supabase: ReturnType<typeof getAdminClient>,
  q: string
): Promise<AdminOrderRow[]> {
  const { data } = await supabase
    .from("orders")
    .select(ADMIN_ROW_SELECT)
    .ilike("order_no", `%${escapeLike(q)}%`)
    .order("created_at", { ascending: false })
    .limit(DEEP_LOOKUP_LIMIT);
  return (data ?? []) as unknown as AdminOrderRow[];
}

/**
 * Data for the admin dashboard: the most recent ~1,000 orders (customer
 * embedded, no items) reduced in JS — fine at a cleaners' scale. Search narrows
 * by order no / customer name / phone; order-no matches older than the window
 * are pulled in via an extra whole-table `ilike` lookup and merged, so typing an
 * exact number always finds it. Stat counts come from the search-narrowed pool
 * (all statuses); the caller applies `status` to filter the returned rows.
 */
export async function getAdminDashboard(
  supabase: ReturnType<typeof getAdminClient>,
  opts: { status?: OrderStatus | "all"; q?: string } = {}
): Promise<AdminDashboardResult> {
  const filter = opts.status ?? "all";
  const q = (opts.q ?? "").trim();

  // 1. Window: the most recent orders, newest first.
  const { data: windowData, error: windowErr } = await supabase
    .from("orders")
    .select(ADMIN_ROW_SELECT)
    .order("created_at", { ascending: false })
    .limit(DASHBOARD_WINDOW);
  if (windowErr) throw new Error("Could not load the dashboard.");
  const windowRows = (windowData ?? []) as unknown as AdminOrderRow[];

  // 2. Narrow the window by search (order no / name / phone).
  const pool = q ? windowRows.filter((r) => matchesQuery(r, q)) : windowRows;

  // 3. Stat counts over the search-narrowed pool, all statuses.
  const byStatus = emptyStatusCounts();
  for (const r of pool) byStatus[r.status] += 1;
  const newToday = pool.filter((r) => isToday(r.created_at)).length;

  // 4. Apply the active status chip to the table rows.
  let rows = filter === "all" ? pool : pool.filter((r) => r.status === filter);

  // 5. Merge whole-table order_no matches not already in the window, so a
  //    number from before the ~1,000-order window still shows up. Keep the
  //    window rows as-is; only append deep-lookup rows that are genuinely new
  //    (a dedupe set seeded with the current rows must not also drop them).
  if (q) {
    const known = new Set(rows.map((r) => r.id));
    const extra = (await deepOrderNoLookup(supabase, q)).filter(
      (r) => !known.has(r.id) && (filter === "all" || r.status === filter)
    );
    rows = [...rows, ...extra].sort((a, b) =>
      a.created_at < b.created_at ? 1 : -1
    );

    // Belt-and-braces: if the (bounded) partial lookup didn't surface an exact
    // order-number match, fetch it directly — the number is unique.
    if (!rows.some((r) => r.order_no.toLowerCase() === q.toLowerCase())) {
      const lookup = await supabase
        .from("orders")
        .select(ADMIN_ROW_SELECT)
        .eq("order_no", q)
        .maybeSingle();
      const exact = (lookup.data ?? null) as AdminOrderRow | null;
      if (exact && (filter === "all" || exact.status === filter)) {
        rows = [exact, ...rows];
      }
    }
  }

  return { rows, byStatus, newToday };
}

/**
 * Total item count (sum of quantities) per order for a set of order ids —
 * fetched only for the orders on the dashboard page actually being shown.
 */
export async function getOrderItemCounts(
  supabase: ReturnType<typeof getAdminClient>,
  orderIds: string[]
): Promise<Record<string, number>> {
  const totals: Record<string, number> = {};
  if (orderIds.length === 0) return totals;
  const { data } = await supabase
    .from("order_items")
    .select("order_id, quantity")
    .in("order_id", orderIds);
  for (const item of data ?? []) {
    totals[item.order_id] = (totals[item.order_id] ?? 0) + Number(item.quantity);
  }
  return totals;
}
