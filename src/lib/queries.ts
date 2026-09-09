import "server-only";

import { getAdminClient, isDbAvailable } from "@/lib/supabase/admin";
import { defaultServices, site } from "@/lib/site";
import {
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

/** Default rows per dashboard page. */
export const ADMIN_PER_PAGE = 25;

/** A customer as embedded on dashboard rows (summary only). */
export interface AdminOrderCustomer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
}

/** A dashboard row: order + its customer + the order's total item count. */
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
  /** Sum of item quantities on this order. */
  item_count: number;
}

export interface AdminDashboardResult {
  /** The requested page of matching rows, newest first. */
  rows: AdminOrderRow[];
  /** Per-status counts over the search-narrowed set (all statuses, so a status
   * chip narrows the table without moving the cards). */
  byStatus: Record<OrderStatus, number>;
  /** Orders placed today (business timezone) within the search-narrowed set. */
  newToday: number;
  /** Exact number of rows matching search + status filter. */
  total: number;
  /** 1-based page actually returned (clamped into range). */
  page: number;
  totalPages: number;
}

/** One row as returned by the admin_search_orders RPC (flat customer columns). */
interface SearchRpcRow {
  id: string;
  order_no: string;
  customer_id: string;
  status: OrderStatus;
  pickup_date: string;
  pickup_time_window: string;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
  customer_full_name: string;
  customer_phone: string;
  customer_email: string | null;
  customer_address: string | null;
  item_count: number | string;
  total_count: number | string;
}

/** One row from the admin_order_stats RPC. */
interface StatsRpcRow {
  received: number | string;
  cleaning: number | string;
  ready: number | string;
  delivered: number | string;
  cancelled: number | string;
  new_today: number | string;
  total: number | string;
}

/** Re-nests the RPC's flat customer columns into the shape pages consume. */
function toAdminRow(r: SearchRpcRow): AdminOrderRow {
  return {
    id: r.id,
    order_no: r.order_no,
    customer_id: r.customer_id,
    status: r.status,
    pickup_date: r.pickup_date,
    pickup_time_window: r.pickup_time_window,
    special_instructions: r.special_instructions,
    created_at: r.created_at,
    updated_at: r.updated_at,
    item_count: Number(r.item_count ?? 0),
    customer: {
      id: r.customer_id,
      full_name: r.customer_full_name,
      phone: r.customer_phone,
      email: r.customer_email,
      address: r.customer_address,
    },
  };
}

/**
 * Data for the admin dashboard. Search, status filtering, pagination and the
 * stat-card counts all run in Postgres (migration 0004), so results are exact
 * at any table size rather than limited to a recent window.
 *
 * Both RPCs are SECURITY INVOKER, so they execute under the caller's RLS —
 * pass the *cookie-session* admin client here, not the service-role client.
 *
 * Counts apply the search but not the status filter, matching the UI: picking a
 * status chip narrows the table without moving the cards above it.
 */
export async function getAdminDashboard(
  supabase: ReturnType<typeof getAdminClient>,
  opts: {
    status?: OrderStatus | "all";
    q?: string;
    page?: number;
    perPage?: number;
  } = {}
): Promise<AdminDashboardResult> {
  const status = opts.status && opts.status !== "all" ? opts.status : null;
  const q = (opts.q ?? "").trim() || null;
  const perPage = Math.max(1, opts.perPage ?? ADMIN_PER_PAGE);
  const requestedPage = Math.max(1, Math.floor(opts.page ?? 1));

  const [statsRes, firstPage] = await Promise.all([
    supabase.rpc("admin_order_stats", { p_q: q, p_tz: site.timezone }),
    supabase.rpc("admin_search_orders", {
      p_q: q,
      p_status: status,
      p_limit: perPage,
      p_offset: (requestedPage - 1) * perPage,
    }),
  ]);

  if (statsRes.error) throw new Error("Could not load the dashboard.");
  if (firstPage.error) throw new Error("Could not load the dashboard.");

  const stats = ((statsRes.data ?? [])[0] ?? null) as StatsRpcRow | null;
  const byStatus = {
    received: Number(stats?.received ?? 0),
    cleaning: Number(stats?.cleaning ?? 0),
    ready: Number(stats?.ready ?? 0),
    delivered: Number(stats?.delivered ?? 0),
    cancelled: Number(stats?.cancelled ?? 0),
  } satisfies Record<OrderStatus, number>;

  let raw = (firstPage.data ?? []) as SearchRpcRow[];
  const total = Number(raw[0]?.total_count ?? 0);
  const totalPages = Math.max(1, Math.ceil(total / perPage));

  // A page number past the end (stale link, or the result set shrank) would
  // otherwise render an empty table — re-fetch the last real page instead.
  let page = requestedPage;
  if (raw.length === 0 && total > 0 && requestedPage > totalPages) {
    page = totalPages;
    const retry = await supabase.rpc("admin_search_orders", {
      p_q: q,
      p_status: status,
      p_limit: perPage,
      p_offset: (page - 1) * perPage,
    });
    if (retry.error) throw new Error("Could not load the dashboard.");
    raw = (retry.data ?? []) as SearchRpcRow[];
  }

  return {
    rows: raw.map(toAdminRow),
    byStatus,
    newToday: Number(stats?.new_today ?? 0),
    total,
    page,
    totalPages,
  };
}
