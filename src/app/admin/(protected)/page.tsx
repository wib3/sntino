import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession } from "@/lib/require-admin";
import { listOrders } from "@/lib/queries";
import { formatDate, formatDateTime, prettyPhone } from "@/lib/format";
import { FLOW, STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import type { OrderStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false },
};

const FILTERS: ("all" | OrderStatus)[] = ["all", ...FLOW, "cancelled"];

function isStatus(s: string | undefined): s is OrderStatus | "all" {
  return s !== undefined && (FILTERS as readonly string[]).includes(s);
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const sp = await searchParams;
  const filter = isStatus(String(sp.status ?? "all")) ? String(sp.status) : "all";
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const tone = sp.tone === "err" ? "err" : "ok";

  const orders = await listOrders(session.supabase, { limit: 200 });
  const counts = new Map<string, number>();
  for (const s of FILTERS) {
    counts.set(
      s,
      s === "all" ? orders.length : orders.filter((o) => o.status === s).length
    );
  }
  const shown = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  return (
    <div>
      {msg && (
        <div
          className={`mb-6 rounded-xl px-4 py-3 text-sm ${
            tone === "err"
              ? "border border-rose-200 bg-rose-50 text-rose-700"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {msg}
        </div>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Incoming pickups and their live status.
          </p>
        </div>
        <span className="text-sm text-slate-500">
          {orders.length} total {orders.length === 1 ? "order" : "orders"}
        </span>
      </div>

      {/* Filter chips */}
      <div className="mt-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/admin" : `/admin?status=${f}`}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              filter === f
                ? "bg-slate-900 text-white"
                : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {f === "all" ? "All" : STATUS_LABEL[f]}
            <span
              className={`ml-1.5 ${filter === f ? "text-slate-300" : "text-slate-400"}`}
            >
              {counts.get(f)}
            </span>
          </Link>
        ))}
      </div>

      {/* Orders table */}
      {shown.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <p className="text-lg font-semibold text-slate-700">No orders here yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            New online bookings will appear in this dashboard as soon as the
            database is connected.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Order
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Customer
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Pickup
                  </th>
                  <th scope="col" className="px-5 py-3 text-center font-semibold">
                    Items
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Placed
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {shown.map((o) => (
                  <tr key={o.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/admin/orders/${o.id}`}
                        className="font-bold text-blue-700 hover:text-blue-800"
                      >
                        {o.order_no}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-800">{o.customer.full_name}</p>
                      <p className="text-xs text-slate-500">{prettyPhone(o.customer.phone)}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <p>{formatDate(o.pickup_date)}</p>
                      <p className="text-xs text-slate-400">{o.pickup_time_window}</p>
                    </td>
                    <td className="px-5 py-3.5 text-center text-slate-600">
                      {o.items.reduce((n, it) => n + it.quantity, 0)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`chip ${STATUS_COLOR[o.status]}`}>
                        {STATUS_LABEL[o.status]}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right text-xs text-slate-500">
                      {formatDateTime(o.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
