import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccountSession } from "@/lib/require-customer";
import { getOrderDetailForCustomer } from "@/lib/queries";
import { formatDate, formatDateTime, formatMoney, prettyPhone } from "@/lib/format";
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import { StatusTimeline } from "@/components/StatusTimeline";

export const metadata: Metadata = {
  title: "Order",
  robots: { index: false },
};

export default async function AccountOrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await requireAccountSession();
  if (!session.customer) notFound();

  const { id } = await params;
  // Ownership is verified inside the query — someone else's order is a 404.
  const order = await getOrderDetailForCustomer(id, session.customer.id);
  if (!order) notFound();

  const total = order.items.reduce(
    (sum, it) => sum + Number(it.unit_price) * it.quantity,
    0
  );
  const itemCount = order.items.reduce((sum, it) => sum + it.quantity, 0);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <Link
        href="/account"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        ← Back to my orders
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-slate-500">Order</p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            {order.order_no}
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Placed {formatDateTime(order.created_at)}
          </p>
        </div>
        <span className={`chip ${STATUS_COLOR[order.status]}`}>
          {STATUS_LABEL[order.status]}
        </span>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-5 text-sm text-slate-600">
          <p>
            <span className="text-slate-400">Pickup:</span>{" "}
            {formatDate(order.pickup_date)} · {order.pickup_time_window}
          </p>
          <p>
            <span className="text-slate-400">Contact:</span>{" "}
            {prettyPhone(order.customer.phone)}
          </p>
        </div>

        <div className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Garments ({itemCount})
          </p>
          <ul className="mt-2 divide-y divide-slate-100">
            {order.items.map((it) => (
              <li
                key={it.id}
                className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
              >
                <span className="text-slate-800">
                  <span className="font-semibold">{it.quantity}×</span>{" "}
                  {it.garment_label}
                  {it.service_name && (
                    <span className="text-slate-500"> · {it.service_name}</span>
                  )}
                </span>
                <span className="font-medium text-slate-700">
                  {formatMoney(Number(it.unit_price) * it.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex justify-between border-t border-slate-100 pt-3">
            <span className="text-sm font-semibold text-slate-900">Total</span>
            <span className="text-base font-extrabold text-blue-700">
              {formatMoney(total)}
            </span>
          </div>
        </div>

        {order.special_instructions && (
          <p className="mt-5 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span className="font-semibold">Special instructions: </span>
            {order.special_instructions}
          </p>
        )}

        <div className="mt-6 border-t border-slate-100 pt-6">
          <StatusTimeline status={order.status} history={order.history} />
        </div>
      </div>

      <div className="mt-6 text-center">
        <Link href="/book" className="btn btn-primary">
          Book another pickup
        </Link>
      </div>
    </div>
  );
}
