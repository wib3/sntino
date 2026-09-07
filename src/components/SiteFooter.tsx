import Link from "next/link";
import { site } from "@/lib/site";

const FOOTER_NAV = [
  { href: "/services", label: "Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/book", label: "Book a pickup" },
  { href: "/track", label: "Track an order" },
  { href: "/about", label: "About us" },
  { href: "/contact", label: "Contact" },
];

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-slate-900 text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <p className="text-lg font-bold text-white">{site.name}</p>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-400">
              {site.description}
            </p>
            <a href={site.contact.phoneHref} className="mt-4 inline-block font-semibold text-white">
              {site.contact.phone}
            </a>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Explore
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {FOOTER_NAV.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-slate-300 transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Hours
            </p>
            <ul className="mt-3 space-y-2 text-sm">
              {site.hours.map((h) => (
                <li key={h.days} className="flex justify-between gap-4">
                  <span>{h.days}</span>
                  <span className="text-slate-400">{h.time}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-slate-400">
              {site.contact.address}
              <br />
              {site.contact.city}
            </p>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
          <Link href="/admin/login" className="hover:text-slate-300">
            Staff login
          </Link>
        </div>
      </div>
    </footer>
  );
}
