import "server-only";

import { getAdminClient, isDbAvailable } from "@/lib/supabase/admin";
import { defaultServices } from "@/lib/site";
import type {
  OrderDetail,
  OrderStatus,
  OrderStatusHistory,
  Service,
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

/** A listed order row: orders joined with customer (+ items, no history yet). */
interface ListedRow {
  id: string;
  order_no: string;
  customer_id: string;
  status: OrderStatus;
  pickup_date: string;
  pickup_time_window: string;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
  customer: {
    id: string;
    full_name: string;
    phone: string;
    email: string | null;
    address: string | null;
    created_at: string;
  };
  items?: RawItem[];
  history?: OrderStatusHistory[];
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

/** Orders newest-first for the admin dashboard, optionally filtered by status. */
export async function listOrders(
  supabase: ReturnType<typeof getAdminClient>,
  opts: { status?: OrderStatus | "all"; limit?: number } = {}
): Promise<OrderDetail[]> {
  let q = supabase
    .from("orders")
    .select("*, customer:customers(*), items:order_items(*, service:services(name))")
    .order("created_at", { ascending: false })
    .limit(opts.limit ?? 200);

  if (opts.status && opts.status !== "all") {
    q = q.eq("status", opts.status);
  }
  const { data, error } = await q;
  if (error) throw new Error("Could not load orders.");

  const rows = (data ?? []) as ListedRow[];
  return rows.map((row) => ({
    ...row,
    items: (row.items ?? []).map(withServiceName),
    history: row.history ?? [],
  }));
}
