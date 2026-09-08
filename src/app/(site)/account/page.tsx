import type { Metadata } from "next";
import Link from "next/link";
import { requireAccountSession } from "@/lib/require-customer";
import { listOrdersForCustomer } from "@/lib/queries";
import { formatDate, formatMoney } from "@/lib/format";
import { STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import { signOutAccountAction } from "@/lib/actions/account";

export const metadata: Metadata = {
  title: "My orders",
  robots: { index: false },
};

export default async function AccountDashboardPage() {
  const session = await requireAccountSession();
  const { customer } = session;
  const orders = customer
    ? await listOrdersForCustomer(customer.id)
    : [];

  const firstName = customer?.full_name.trim().split(/\s+/)[0] ?? "there";
  const openCount = orders.filter((o) =>
    ["received", "cleaning", "ready"].includes(o.status)
  ).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
            My account
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Hi {firstName} 👋
          </h1>
          <p className="mt-2 text-slate-600">
            {orders.length === 0
              ? "You haven't placed any orders yet."
              : `You have ${orders.length} ${orders.length === 1 ? "order" : "orders"} — ${openCount} ${openCount === 1 ? "is" : "are"} still in progress.`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/book" className="btn btn-primary">
            Book a pickup
          </Link>
          <form action={signOutAccountAction}>
            <button type="submit" className="btn btn-secondary">
              Sign out
            </button>
          </form>
        </div>
      </div>

      {orders.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <p className="text-lg font-semibold text-slate-700">No orders yet</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            When you book a pickup it will show up here, and you can follow it
            from received to delivered.
          </p>
          <Link href="/book" className="btn btn-primary mt-6">
            Schedule your first pickup
          </Link>
        </div>
      ) : (
        <ul className="mt-10 space-y-4">
          {orders.map((o) => {
            const total = o.items.reduce(
              (sum, it) => sum + Number(it.unit_price) * it.quantity,
              0
            );
            const itemCount = o.items.reduce((sum, it) => sum + it.quantity, 0);
            return (
              <li key={o.id}>
                <Link
                  href={`/account/orders/${o.id}`}
                  className="group flex items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-300 hover:shadow-md"
                >
                  <div>
                    <p className="text-base font-extrabold tracking-tight text-slate-900 group-hover:text-blue-700">
                      {o.order_no}
                    </p>
                    <p className="mt-1 text-sm text-slate-500">
                      Pickup {formatDate(o.pickup_date)} · {o.pickup_time_window}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {itemCount} {itemCount === 1 ? "item" : "items"} ·{" "}
                      {formatMoney(total)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className={`chip ${STATUS_COLOR[o.status]}`}>
                      {STATUS_LABEL[o.status]}
                    </span>
                    <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600">
                      →
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
