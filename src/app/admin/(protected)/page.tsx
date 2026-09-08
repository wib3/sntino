import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession } from "@/lib/require-admin";
import { getAdminDashboard, getOrderItemCounts } from "@/lib/queries";
import { formatDate, formatDateTime, prettyPhone } from "@/lib/format";
import { FLOW, STATUS_COLOR, STATUS_LABEL } from "@/lib/status";
import type { OrderStatus } from "@/lib/types";

export const metadata: Metadata = {
  title: "Admin dashboard",
  robots: { index: false },
};

const PER_PAGE = 25;
const FILTERS: ("all" | OrderStatus)[] = ["all", ...FLOW, "cancelled"];

const STATUS_CARDS: { status: OrderStatus }[] = [
  { status: "received" },
  { status: "cleaning" },
  { status: "ready" },
  { status: "delivered" },
];

function isStatus(s: string): s is "all" | OrderStatus {
  return (FILTERS as readonly string[]).includes(s);
}

/** Build an /admin href that preserves the pieces the visitor chose. */
function dashboardHref(opts: {
  status?: "all" | OrderStatus;
  q?: string;
  page?: number;
}): string {
  const params = new URLSearchParams();
  if (opts.status && opts.status !== "all") params.set("status", opts.status);
  if (opts.q) params.set("q", opts.q);
  if (opts.page && opts.page > 1) params.set("page", String(opts.page));
  const s = params.toString();
  return s ? `/admin?${s}` : "/admin";
}

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const sp = await searchParams;
  const rawStatus = String(sp.status ?? "all");
  const filter: "all" | OrderStatus = isStatus(rawStatus) ? rawStatus : "all";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const rawPage = Number(sp.page ?? "1");
  const requestedPage =
    Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const tone = sp.tone === "err" ? "err" : "ok";

  const dashboard = await getAdminDashboard(session.supabase, {
    status: filter,
    q: q || undefined,
  });

  const rows = dashboard.rows;
  const total = rows.length;
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(requestedPage, totalPages);
  const start = (page - 1) * PER_PAGE;
  const visible = rows.slice(start, start + PER_PAGE);
  const itemCounts = await getOrderItemCounts(
    session.supabase,
    visible.map((o) => o.id)
  );

  const allCount = Object.values(dashboard.byStatus).reduce((a, b) => a + b, 0);
  const searching = q.length > 0;
  const filtered = filter !== "all";
  const isSearching = searching || filtered;
  const startEnd = Math.min(start + PER_PAGE, total);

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

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Incoming pickups and their live status.
          </p>
        </div>

        {/* Search — GET form so results are shareable/bookmarkable; the active
            status chip is carried along via a hidden input. */}
        <form action="/admin" method="get" className="flex w-full gap-2 sm:w-auto">
          <input type="hidden" name="status" value={filter} />
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Search order no, name or phone"
            aria-label="Search orders by number, customer name or phone"
            className="field min-w-0 flex-1 sm:w-72"
          />
          <button type="submit" className="btn btn-primary whitespace-nowrap">
            Search
          </button>
        </form>
      </div>

      {/* Stat cards — New today + per-status. Cards reflect the search-narrowed
          pool; a status chip narrows the table below without moving the cards. */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            New today
          </p>
          <p className="mt-1 text-3xl font-extrabold text-blue-700">
            {dashboard.newToday}
          </p>
        </div>
        {STATUS_CARDS.map((card) => {
          const active = filter === card.status;
          return (
            <Link
              key={card.status}
              href={dashboardHref({ status: card.status, q })}
              aria-current={active ? "page" : undefined}
              className={`rounded-2xl border p-4 shadow-sm transition ${
                active
                  ? "border-blue-600 bg-white ring-2 ring-blue-600/30"
                  : "border-slate-200 bg-white hover:border-blue-300"
              }`}
            >
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {STATUS_LABEL[card.status]}
              </p>
              <p className="mt-1 text-3xl font-extrabold text-slate-900">
                {dashboard.byStatus[card.status]}
              </p>
            </Link>
          );
        })}
      </div>

      {/* Status filter chips — keep the active search term. */}
      <div className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map((f) => {
          const count = f === "all" ? allCount : dashboard.byStatus[f];
          const active = filter === f;
          return (
            <Link
              key={f}
              href={dashboardHref({ status: f, q })}
              aria-current={active ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
              }`}
            >
              {f === "all" ? "All" : STATUS_LABEL[f]}
              <span
                className={`ml-1.5 ${
                  active ? "text-slate-300" : "text-slate-400"
                }`}
              >
                {count}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Result summary / clear search */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-500">
          {isSearching && total > 0 ? (
            <>
              Showing{" "}
              <span className="font-semibold text-slate-700">
                {start + 1}–{startEnd}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-slate-700">{total}</span>{" "}
              {total === 1 ? "order" : "orders"}
              {searching && (
                <>
                  {" "}
                  matching{" "}
                  <span className="font-semibold text-slate-700">“{q}”</span>
                </>
              )}
            </>
          ) : total > 0 ? (
            <>
              <span className="font-semibold text-slate-700">{total}</span>{" "}
              {total === 1 ? "order" : "orders"}
            </>
          ) : null}
        </p>
        {searching && (
          <Link
            href={dashboardHref({ status: "all" })}
            className="text-sm font-semibold text-blue-700 hover:text-blue-800"
          >
            Clear search
          </Link>
        )}
      </div>

      {/* Orders table */}
      {total === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <p className="text-lg font-semibold text-slate-700">
            {isSearching ? "No orders found" : "No orders here yet"}
          </p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">
            {isSearching
              ? "Try a different order number, name or phone — or clear the search to see all orders."
              : "New online bookings will appear in this dashboard as soon as the database is connected."}
          </p>
          {isSearching && (
            <Link
              href={dashboardHref({ status: "all" })}
              className="btn btn-secondary mt-6"
            >
              Clear search &amp; filters
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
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
                {visible.map((o) => (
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
                      <p className="font-medium text-slate-800">
                        {o.customer.full_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        {prettyPhone(o.customer.phone)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      <p>{formatDate(o.pickup_date)}</p>
                      <p className="text-xs text-slate-400">
                        {o.pickup_time_window}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-center text-slate-600">
                      {itemCounts[o.id] ?? 0}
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

      {/* Pagination */}
      {total > PER_PAGE && (
        <div className="mt-6 flex items-center justify-between gap-4">
          {page > 1 ? (
            <Link
              href={dashboardHref({ status: filter, q, page: page - 1 })}
              className="btn btn-secondary"
            >
              ← Newer
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-400">
              ← Newer
            </span>
          )}
          <span className="text-sm text-slate-500">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <Link
              href={dashboardHref({ status: filter, q, page: page + 1 })}
              className="btn btn-secondary"
            >
              Older →
            </Link>
          ) : (
            <span className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-400">
              Older →
            </span>
          )}
        </div>
      )}

      {total > 0 && (
        <p className="mt-4 text-xs text-slate-400">
          Cards and the table cover the most recent 1,000 orders. Search by an
          exact order number to reach older ones.
        </p>
      )}
    </div>
  );
}
