"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/require-admin";
import { notifyStatusChange } from "@/lib/notify";
import { isSupabaseConfigured } from "@/lib/env";
import { nextStatus } from "@/lib/status";
import type { OrderStatus } from "@/lib/types";

const NOT_CONFIGURED =
  "The database isn't connected yet. Add your Supabase keys to .env.local (see the README).";

/** Redirect back with a flash message. Never returns. */
function flash(msg: string, tone: "ok" | "err" = "ok", path = "/admin"): never {
  redirect(`${path}?msg=${encodeURIComponent(msg)}&tone=${tone}`);
}

/* ------------------------------ Auth ------------------------------ */

export type LoginState = { error?: string; email?: string };

/** Admin email/password sign-in (Supabase Auth, cookie session). */
export async function loginAction(
  _prev: LoginState,
  formData: FormData
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  if (!isSupabaseConfigured()) {
    return { error: NOT_CONFIGURED, email };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "Incorrect email or password.", email };
  }
  redirect("/admin");
}

export async function signOutAction(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/admin/login");
}

/* ------------------------------ Orders ------------------------------ */

/** Valid target statuses an order may move to from its current one. */
function allowedTargets(current: OrderStatus): OrderStatus[] {
  if (current === "delivered" || current === "cancelled") return [];
  const next = nextStatus(current);
  const targets: OrderStatus[] = next ? [next] : [];
  // Any active order may be cancelled at any time.
  targets.push("cancelled");
  return targets;
}

/** Advance (or cancel) an order: update status + history row + notify. */
export async function updateStatusAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) flash("You must sign in to manage orders.", "err", "/admin/login");

  const orderId = String(formData.get("orderId") ?? "");
  const target = String(formData.get("status") ?? "") as OrderStatus;
  const note = String(formData.get("note") ?? "").trim() || null;
  if (!orderId) flash("Missing order.", "err");

  const supabase = session.supabase;
  const { data: order } = await supabase
    .from("orders")
    .select("id, order_no, status, pickup_date, customer_id")
    .eq("id", orderId)
    .maybeSingle();
  if (!order) flash("Order not found.", "err", `/admin/orders/${orderId}`);

  if (!allowedTargets(order.status).includes(target)) {
    flash("That status change isn't allowed.", "err", `/admin/orders/${orderId}`);
  }

  const { error } = await supabase
    .from("orders")
    .update({ status: target, updated_at: new Date().toISOString() })
    .eq("id", orderId);
  if (error) flash("Could not update the order.", "err", `/admin/orders/${orderId}`);

  await supabase.from("order_status_history").insert({
    order_id: orderId,
    status: target,
    note,
    changed_by: session.user.id,
  });

  // Notify the customer of the change (email when configured, else stub).
  const { data: customer } = await supabase
    .from("customers")
    .select("full_name, email")
    .eq("id", order.customer_id)
    .maybeSingle();
  await notifyStatusChange({
    orderNo: order.order_no,
    status: target,
    customerName: customer?.full_name ?? "there",
    customerEmail: customer?.email ?? null,
    pickupDate: order.pickup_date,
  });

  flash(`Order ${order.order_no} updated to "${target}".`, "ok", `/admin/orders/${orderId}`);
}

/* ------------------------------ Services ------------------------------ */

export async function saveServiceAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) flash("You must sign in to manage services.", "err", "/admin/login");

  const id = String(formData.get("id") ?? "").trim() || undefined;
  const name = String(formData.get("name") ?? "").trim();
  const description = String(formData.get("description") ?? "").trim() || null;
  const unit = String(formData.get("unit") ?? "").trim() || "item";
  const rawPrice = String(formData.get("base_price") ?? "").trim();
  const is_active =
    formData.get("is_active") === "on" || formData.get("is_active") === "true";

  if (name.length < 2) flash("Service name is required.", "err", "/admin/services");
  const price = Number(rawPrice);
  if (!Number.isFinite(price) || price < 0) {
    flash("Enter a valid (non-negative) price.", "err", "/admin/services");
  }

  const supabase = session.supabase;
  const row = { name, description, unit, base_price: price, is_active };
  const { error } = id
    ? await supabase
        .from("services")
        .update({ ...row, updated_at: new Date().toISOString() })
        .eq("id", id)
    : await supabase.from("services").insert(row);
  if (error) flash("Could not save the service: " + error.message, "err", "/admin/services");

  flash(`Service "${name}" saved.`, "ok", "/admin/services");
}

export async function toggleServiceAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) flash("You must sign in to manage services.", "err", "/admin/login");

  const id = String(formData.get("id") ?? "");
  const active = formData.get("active") === "true";
  const supabase = session.supabase;
  await supabase
    .from("services")
    .update({ is_active: active, updated_at: new Date().toISOString() })
    .eq("id", id);
  flash("Service updated.", "ok", "/admin/services");
}

export async function deleteServiceAction(formData: FormData): Promise<void> {
  const session = await getAdminSession();
  if (!session) flash("You must sign in to manage services.", "err", "/admin/login");

  const id = String(formData.get("id") ?? "");
  const supabase = session.supabase;
  const { error } = await supabase.from("services").delete().eq("id", id);
  if (error) {
    flash(
      "Can't delete — it's used by existing orders. Archive it instead.",
      "err",
      "/admin/services"
    );
  }
  flash("Service deleted.", "ok", "/admin/services");
}
