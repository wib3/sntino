import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/require-admin";
import { signOutAction } from "@/lib/actions/admin";
import { site } from "@/lib/site";
import { AdminTabs } from "@/components/admin/AdminTabs";

const TABS = [
  { href: "/admin", label: "Orders", match: "exact" as const },
  { href: "/admin/services", label: "Services", match: "prefix" as const },
];

export default async function AdminProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAdminSession();
  if (!session) redirect("/admin/login");

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="sticky top-0 z-30 bg-slate-900 text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-blue-600 text-xs font-bold">
              S
            </span>
            <span className="text-sm font-bold tracking-tight">{site.name}</span>
            <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-300">
              Admin
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-slate-300 sm:inline">
              {session.user.email}
            </span>
            <form action={signOutAction}>
              <button type="submit" className="rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white">
                Sign out
              </button>
            </form>
          </div>
        </div>
      </header>

      <AdminTabs items={TABS} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">{children}</main>
    </div>
  );
}
