import Link from "next/link";
import { hasAuthCookie } from "@/lib/require-customer";
import { site } from "@/lib/site";

const NAV = [
  { href: "/services", label: "Services" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

function BrandMark() {
  return (
    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-700 text-white shadow-sm">
      <svg viewBox="0 0 24 24" fill="none" className="h-5 w-5" aria-hidden="true">
        <path
          d="M4 7c0-.8.6-1.4 1.4-1.4h13.2c.8 0 1.4.6 1.4 1.4v1.5c0 .9-.7 1.6-1.6 1.6H5.6C4.7 10.1 4 9.4 4 8.5V7Z"
          fill="currentColor"
          opacity="0.9"
        />
        <path
          d="M7.5 10.5h9v4a2.25 2.25 0 0 1-2.25 2.25h-4.5A2.25 2.25 0 0 1 7.5 14.5v-4Z"
          fill="currentColor"
          opacity="0.55"
        />
      </svg>
    </span>
  );
}

export async function SiteHeader() {
  // Cookie-presence check only — no network round-trip on every page. The real
  // membership check happens in the account/admin guards.
  const signedIn = await hasAuthCookie();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5">
          <BrandMark />
          <span className="text-lg font-bold tracking-tight text-slate-900">
            {site.name}
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2.5">
          <a
            href={site.contact.phoneHref}
            className="hidden text-sm font-medium text-slate-600 hover:text-slate-900 xl:inline"
          >
            {site.contact.phone}
          </a>

          {signedIn ? (
            <Link
              href="/account"
              className="hidden rounded-lg px-3 py-2 text-sm font-semibold text-blue-700 transition hover:bg-blue-50 sm:inline-flex"
            >
              My orders
            </Link>
          ) : (
            <Link
              href="/account/login"
              className="hidden rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 sm:inline-flex"
            >
              Sign in
            </Link>
          )}

          <Link href="/book" className="btn btn-primary">
            Book pickup
          </Link>
        </div>
      </div>
    </header>
  );
}
