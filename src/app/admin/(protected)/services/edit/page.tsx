import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getAdminSession } from "@/lib/require-admin";
import { saveServiceAction } from "@/lib/actions/admin";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Edit service",
  robots: { index: false },
};

export default async function AdminServiceEditPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  const sp = await searchParams;
  const id = typeof sp.id === "string" ? sp.id : undefined;
  const editing = Boolean(id);

  let name = "";
  let description = "";
  let unit = "item";
  let base_price = "";
  let is_active = true;

  if (editing) {
    const { data: svc } = await session.supabase
      .from("services")
      .select("*")
      .eq("id", id)
      .maybeSingle();
    if (!svc) notFound();
    name = svc.name;
    description = svc.description ?? "";
    unit = svc.unit ?? "item";
    base_price = String(svc.base_price);
    is_active = svc.is_active;
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Link
        href="/admin/services"
        className="inline-flex items-center gap-1 text-sm font-medium text-slate-500 transition hover:text-slate-800"
      >
        ← Back to services
      </Link>

      <h1 className="mt-4 text-2xl font-bold text-slate-900">
        {editing ? "Edit service" : "Add a service"}
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Changes appear on the public site immediately.
      </p>

      <form action={saveServiceAction} className="mt-6 space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {editing && <input type="hidden" name="id" value={id} />}

        <div>
          <label htmlFor="name" className="field-label">
            Service name
          </label>
          <input
            id="name"
            name="name"
            required
            className="field"
            defaultValue={name}
            placeholder="e.g. Shirt Laundering"
          />
        </div>

        <div>
          <label htmlFor="description" className="field-label">
            Description
          </label>
          <textarea
            id="description"
            name="description"
            rows={2}
            className="field resize-y"
            defaultValue={description}
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-3">
          <div>
            <label htmlFor="base_price" className="field-label">
              Price ({site.currency})
            </label>
            <input
              id="base_price"
              name="base_price"
              type="number"
              step="0.01"
              min="0"
              required
              className="field"
              defaultValue={base_price}
            />
          </div>
          <div>
            <label htmlFor="unit" className="field-label">
              Charged per
            </label>
            <input
              id="unit"
              name="unit"
              className="field"
              defaultValue={unit}
              placeholder="item"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                name="is_active"
                value="true"
                defaultChecked={is_active}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              Active on site
              {/* Must come after the checkbox: unchecked → this hidden value wins,
                  checked → the checkbox's "true" wins (first entry). */}
              <input type="hidden" name="is_active" value="false" />
            </label>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-5">
          <Link href="/admin/services" className="btn btn-secondary">
            Cancel
          </Link>
          <button type="submit" className="btn btn-primary">
            {editing ? "Save changes" : "Add service"}
          </button>
        </div>
      </form>
    </div>
  );
}
