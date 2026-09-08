/**
 * Row types that mirror the Supabase schema (see supabase/migrations/0001_init.sql).
 * PostgREST returns numeric columns as numbers or strings depending on scale, so
 * money fields are typed `number | string` and converted with Number().
 */
export const ORDER_STATUSES = [
  "received",
  "cleaning",
  "ready",
  "delivered",
  "cancelled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface Service {
  id: string;
  name: string;
  description: string | null;
  base_price: number | string;
  unit: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  full_name: string;
  phone: string;
  email: string | null;
  address: string | null;
  /** Auth user link (migration 0003); absent on legacy guest rows / older fetches. */
  user_id?: string | null;
  created_at: string;
}

export interface Order {
  id: string;
  order_no: string;
  customer_id: string;
  status: OrderStatus;
  pickup_date: string;
  pickup_time_window: string;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: string;
  order_id: string;
  service_id: string;
  garment_label: string;
  quantity: number;
  unit_price: number | string;
  created_at: string;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: OrderStatus;
  note: string | null;
  changed_by: string | null;
  created_at: string;
}

/** An order item with the service name resolved (added by the query layer). */
export interface OrderItemWithService extends OrderItem {
  service_name?: string | null;
}

export interface Admin {
  user_id: string;
  email: string;
  created_at: string;
}

/** Order + its customer, for list/detail views. */
export interface OrderWithCustomer extends Order {
  customer: Customer;
}

/** Full order detail for the customer account + admin detail pages. */
export interface OrderDetail extends OrderWithCustomer {
  items: OrderItemWithService[];
  history: OrderStatusHistory[];
}

/** A service row with a friendly `price` number accessor precomputed. */
export type ServiceView = Service & { price: number };
