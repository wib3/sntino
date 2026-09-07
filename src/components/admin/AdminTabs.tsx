"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export interface TabItem {
  href: string;
  label: string;
  match?: "exact" | "prefix";
}

/** Admin tab bar with active-state highlighting. */
export function AdminTabs({ items }: { items: TabItem[] }) {
  const pathname = usePathname();
  return (
    <nav className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 sm:px-6">
        {items.map((t) => {
          const active =
            t.match === "exact" ? pathname === t.href : pathname.startsWith(t.href);
          return (
            <Link
              key={t.href}
              href={t.href}
              className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition ${
                active
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.label}
            </Link>
          );
        })}
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="ml-auto whitespace-nowrap border-b-2 border-transparent px-4 py-3 text-sm font-medium text-slate-400 transition hover:text-slate-600"
        >
          View live site ↗
        </a>
      </div>
    </nav>
  );
}
