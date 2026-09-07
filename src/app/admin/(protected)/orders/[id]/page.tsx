import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession } from "@/lib/require-admin";
import { getOrderDetailById } from "@/lib/queries";
import { updateStatusAction } from "@/lib/actions/admin";
import { formatDate, formatDateTime, formatMoney, prettyPhone } from "@/lib/format";
import { nextStatus, STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import { StatusTimeline } from "@/components/StatusTimeline";

export const metadata: Metadata = {
  title: "Order detail",
  robots: { index: false },
};

export default async function AdminOrderDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const { id } = await params;
  const sp = await searchParams;
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const tone = sp.tone === "err" ? "err" : "ok";

  const order = await getOrderDetailById(session.supabase, id);
  if (!order) notFound();

  const total = order.items.reduce(
    (sum, it) => sum + Number(it.unit_price) * it.quantity,
    0
  );
  const next = nextStatus(order.status);
  const done = order.status === "delivered" || order.status === "cancelled";

  return (
    <div>
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        ← Back to orders
      </Link>

      {msg && (
        <div
          className={`mt-4 rounded-xl px-4 py-3 text-sm ${
            tone === "err"
              ? "border border-rose-200 bg-rose-50 text-rose-700"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {msg}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{order.order_no}</h1>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatDateTime(order.created_at)}
          </p>
        </div>
        <span className={`chip ${STATUS_COLOR[order.status]}`}>
          {STATUS_LABEL[order.status]}
        </span>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-5">
        {/* Left: order content */}
        <div className="space-y-6 lg:col-span-3">
          {/* Customer */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Customer
            </h2>
            <div className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
              <p className="text-sm text-slate-800">
                <span className="text-slate-400">Name</span>
                <br />
                <span className="font-semibold">{order.customer.full_name}</span>
              </p>
              <p className="text-sm text-slate-800">
                <span className="text-slate-400">Phone</span>
                <br />
                {prettyPhone(order.customer.phone)}
              </p>
              {order.customer.email && (
                <p className="text-sm text-slate-800">
                  <span className="text-slate-400">Email</span>
                  <br />
                  {order.customer.email}
                </p>
              )}
              <p className="text-sm text-slate-800">
                <span className="text-slate-400">Pickup</span>
                <br />
                {formatDate(order.pickup_date)} · {order.pickup_time_window}
              </p>
            </div>
            {order.customer.address && (
              <p className="mt-3 text-sm text-slate-600">
                <span className="text-slate-400">Pickup address: </span>
                {order.customer.address}
              </p>
            )}
          </section>

          {/* Garments */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Garments
            </h2>
            <ul className="mt-3 divide-y divide-slate-100">
              {order.items.map((it) => (
                <li key={it.id} className="flex items-baseline justify-between gap-4 py-3 text-sm">
                  <span className="text-slate-800">
                    <span className="font-semibold">{it.quantity}×</span>{" "}
                    {it.garment_label}
                    <span className="text-slate-500"> · {it.service_name ?? "Service"}</span>
                  </span>
                  <span className="font-medium text-slate-700">
                    {formatMoney(Number(it.unit_price) * it.quantity)}
                    <span className="ml-2 text-xs text-slate-400">
                      ({formatMoney(it.unit_price)}/u)
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-2 flex justify-between border-t border-slate-100 pt-3">
              <span className="text-sm font-semibold text-slate-900">Total</span>
              <span className="text-base font-extrabold text-blue-700">{formatMoney(total)}</span>
            </div>
          </section>

          {order.special_instructions && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="text-sm font-bold uppercase tracking-wide text-amber-700">
                Special instructions
              </h2>
              <p className="mt-2 text-sm text-amber-900">{order.special_instructions}</p>
            </section>
          )}
        </div>

        {/* Right: status + actions */}
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <StatusTimeline status={order.status} history={order.history} />
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">
              Update status
            </h2>

            {done ? (
              <p className="mt-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                This order is {order.status === "delivered" ? "complete" : "cancelled"} and
                can no longer be changed.
              </p>
            ) : (
              <form action={updateStatusAction} className="mt-3 space-y-4">
                <input type="hidden" name="orderId" value={order.id} />
                <label htmlFor="note" className="field-label">
                  Note <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <input
                  id="note"
                  name="note"
                  className="field"
                  placeholder="e.g. Delicate — handle with care"
                />
                <div className="flex flex-wrap gap-2">
                  {next && (
                    <button
                      type="submit"
                      name="status"
                      value={next}
                      className="btn btn-primary"
                    >
                      Mark {STATUS_LABEL[next].toLowerCase()}
                    </button>
                  )}
                  <button
                    type="submit"
                    name="status"
                    value="cancelled"
                    className="btn btn-danger"
                  >
                    Cancel order
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
