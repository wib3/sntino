import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession } from "@/lib/require-admin";
import {
  deleteServiceAction,
  toggleServiceAction,
} from "@/lib/actions/admin";
import { formatMoney } from "@/lib/format";

export const metadata: Metadata = {
  title: "Manage services",
  robots: { index: false },
};

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const sp = await searchParams;
  const msg = typeof sp.msg === "string" ? sp.msg : null;
  const tone = sp.tone === "err" ? "err" : "ok";

  const { data: services, error } = await session.supabase
    .from("services")
    .select("*")
    .order("name", { ascending: true });

  if (error) {
    return (
      <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
        Could not load services: {error.message}
      </div>
    );
  }

  const rows = services ?? [];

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

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Services &amp; pricing</h1>
          <p className="mt-1 text-sm text-slate-500">
            What customers see on the public Services and Pricing pages.
          </p>
        </div>
        <Link href="/admin/services/edit" className="btn btn-primary">
          Add service
        </Link>
      </div>

      {rows.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white p-14 text-center">
          <p className="text-lg font-semibold text-slate-700">No services yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Add your first service to start taking orders.
          </p>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Service
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Price
                  </th>
                  <th scope="col" className="px-5 py-3 font-semibold">
                    Status
                  </th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((s) => (
                  <tr key={s.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-500">
                        per {s.unit}
                        {s.description ? ` · ${s.description}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                      {formatMoney(s.base_price)}
                    </td>
                    <td className="px-5 py-3.5">
                      <span
                        className={`chip ${
                          s.is_active
                            ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                            : "bg-slate-100 text-slate-500 ring-slate-200"
                        }`}
                      >
                        {s.is_active ? "Active" : "Archived"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-2">
                        <Link
                          href={`/admin/services/edit?id=${s.id}`}
                          className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                        >
                          Edit
                        </Link>
                        <form action={toggleServiceAction}>
                          <input type="hidden" name="id" value={s.id} />
                          <input
                            type="hidden"
                            name="active"
                            value={String(!s.is_active)}
                          />
                          <button
                            type="submit"
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100"
                          >
                            {s.is_active ? "Archive" : "Restore"}
                          </button>
                        </form>
                        <form action={deleteServiceAction}>
                          <input type="hidden" name="id" value={s.id} />
                          <button
                            type="submit"
                            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="mt-4 text-xs text-slate-400">
        Tip: archiving keeps order history intact; deleting only works for
        services with no past orders.
      </p>
    </div>
  );
}
