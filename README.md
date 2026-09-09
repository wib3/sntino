# Sntino Cleaners

A full-stack web app for a dry cleaning business — customer accounts, online
booking, a customer order dashboard, an admin dashboard, and email notifications
on status changes.

**Stack:** Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4) ·
Supabase (Postgres + Auth, with Row Level Security) · deployable to Vercel.
No separate backend — data access runs through Next.js server actions and
server components.

> **Where the work stands and what to do next lives in
> [`docs/PROGRESS.md`](docs/PROGRESS.md).** This README describes the app as it
> is; the progress log records history, decisions and open work. If you are
> resuming after a break, read that file first.

---

## ⚠️ Before this branch runs: apply migration 0004

`src/lib/queries.ts` now calls two Postgres functions that ship in
`supabase/migrations/0004_admin_search.sql`. **Until that migration is applied,
the admin dashboard will error** ("Could not load the dashboard").

Paste `supabase/migrations/0004_admin_search.sql` into the Supabase **SQL
Editor** and run it. DDL cannot be applied from the app or from a script — the
service-role key goes through PostgREST, which does not execute DDL.

Everything else on this branch (public site, sign-up, booking, customer
dashboard, order detail, notifications) works without it.

---

## Features

- **Public site** — Home, Services, Pricing, About, Contact.
- **Customer accounts** (`/account/signup`) — email + password, no email
  provider needed (the auth user is created pre-confirmed via the service role).
  Signing up with a phone or email used on past guest orders **adopts those
  orders** onto the new account.
- **Book a pickup** (`/book`, requires sign-in) — contact details prefilled from
  the account profile, dynamic garment list (per-item service + quantity) with a
  live price estimate, pickup date + window, special instructions. Returns a
  friendly order number like `SNT-2026-0001`.
- **My orders** (`/account`) — per-account dashboard listing orders with a status
  chip (Received → Cleaning → Ready for pickup → Delivered) and a detail page
  with the full status timeline. Ownership is enforced server-side.
- **Admin dashboard** (`/admin`) — staff sign in with Supabase Auth; stat cards,
  search by order no / customer name / phone, status filter chips, pagination,
  advance or cancel orders (records history + notifies the customer), and manage
  the service price list.
- **Notifications** — emailed to the customer on status change via Resend; in
  *stub mode* (no `RESEND_API_KEY`) it logs to the server console.

---

## Setup

### 1. Toolchain

Node 18.18+ (the project is developed on Node 22 LTS) and npm.

If Node isn't installed and you can't use a system package manager, a
user-local install works without root:

```bash
curl -fsSL -o /tmp/node.tar.xz https://nodejs.org/dist/v22.14.0/node-v22.14.0-linux-x64.tar.xz
mkdir -p ~/.local && tar -xJf /tmp/node.tar.xz -C ~/.local
mv ~/.local/node-v22.14.0-linux-x64 ~/.local/node
echo 'export PATH="$HOME/.local/node/bin:$PATH"' >> ~/.zshrc   # or ~/.bashrc
```

### 2. Install and configure

```bash
npm install
cp .env.example .env.local     # then fill in the real values
```

`.env.local` is gitignored and holds:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL — `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key, safe in the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret.** Bypasses RLS — server only |
| `NEXT_PUBLIC_SITE_URL` | Base URL for absolute links in outbound email |
| `RESEND_API_KEY` | Optional. Blank = notification stub mode |
| `NOTIFICATIONS_FROM` | Optional sender identity |

> **Never put real keys in `.env.example`** — that file *is* tracked by git
> (`.gitignore` allowlists it), so anything in it gets published. The
> service-role key grants full RLS-bypassing access to the database.

### 3. Apply migrations

Paste each file into the Supabase **SQL Editor**, in order:

| Migration | What it does |
|---|---|
| `0001_init.sql` | Schema (services, customers, orders, order_items, order_status_history, admins), RLS + `is_admin()` |
| `0002_seed_services.sql` | Curated service price list |
| `0003_customer_accounts.sql` | Adds `customers.user_id` + partial unique index |
| `0004_admin_search.sql` | Trigram indexes + `admin_search_orders` / `admin_order_stats` RPCs |

### 4. Create an admin and run

```bash
npm run create-admin -- "you@example.com" "a-strong-password"
npm run dev
```

Sign in at `/admin/login`; customer sign-up is live at `/account/signup`.

---

## Commands

```bash
npm run dev                                     # dev server on :3000 (turbopack)
npm run build                                   # production build (type-check + lint)
npm test                                        # unit tests (vitest)
npm run test:watch                              # unit tests, watch mode
npx tsc --noEmit                                # type-check only (fast)
npx eslint                                      # lint only
npm run create-admin -- "email" "password"      # staff account (pre-confirmed)
npm run cleanup-smoke                           # remove smoke-test rows (dry run)
npm run cleanup-smoke -- --confirm              # ...and actually delete them
npm run smoke -- <adminEmail> <adminPassword>   # browser smoke (needs npm run dev)
```

---

## Architecture & security model

- **One Supabase Auth pool** for staff and customers. Roles are *membership
  rows*, not auth roles: staff are rows in `public.admins`; customers are
  `public.customers` rows with a `user_id → auth.users` link. `/account` is
  gated by middleware (any auth user), then resolved to the `customers` row
  server-side.
- **RLS is admin-only.** Anonymous users get no direct table access. All
  customer/public flows use the **service-role client**
  (`src/lib/supabase/admin.ts`) with access guarded in code:
  - booking → session user from the cookie, order attached to the resolved
    `customers` row;
  - order reads → explicit `user_id` ownership match before returning data;
  - sign-up → `auth.admin.createUser({ email_confirm: true })`, so self-sign-up
    works before an email provider is wired.
- **Two Supabase clients.** `src/lib/supabase/server.ts` `createClient()` is the
  cookie-session SSR client (runs under RLS) used for admin reads, auth state and
  actions. `src/lib/supabase/admin.ts` is the service-role client (bypasses RLS,
  **server-only**) for customer flows. `hasAuthCookie()` gives the public header
  cheap auth state with no network call.
- **Admin dashboard reads run in Postgres.** `admin_search_orders` and
  `admin_order_stats` (migration 0004) are `SECURITY INVOKER`, so the admin-only
  RLS policies still apply — a non-admin caller gets zero rows, not data. Do not
  convert them to `SECURITY DEFINER` without adding an `is_admin()` guard.
- **Prices are snapshotted** onto each order item at booking time, so editing a
  service later never rewrites past orders.
- **Email is escaped.** `customerName` and the order number are user-supplied and
  are interpolated into the HTML email body, so `notify.ts` escapes them
  (`escapeHtml`, covered by `tests/notify.test.ts`).

### Repository layout

```
src/app/(site)/       public pages + customer account area
src/app/admin/        admin login and protected dashboard
src/components/       forms, header/footer, status timeline
src/lib/              actions, queries, validators, Supabase clients, config
supabase/migrations/  SQL applied by hand in the Supabase SQL Editor
scripts/              create-admin, smoke test, smoke-data cleanup
tests/                vitest unit tests for pure logic
docs/PROGRESS.md      history, decisions, and what to do next
```

---

## Flow maps

### Customer accounts

Files: `src/lib/customer.ts`, `src/lib/require-customer.ts`,
`src/lib/actions/account.ts`, `src/components/account/*`,
`src/app/(site)/account/*`, `middleware.ts`.

**Sign up** (`/account/signup` → `SignupForm` → `signupAction`)
1. Validate `accountSchema` (name, email, normalized phone, password ≥ 8).
2. Service-role `auth.admin.createUser({ email_confirm: true })`. A 409 →
   "An account with that email already exists — sign in instead."
3. `adoptOrCreateCustomer(userId, …)` links past orders and creates the row.
4. Sign the cookie session in → redirect to a validated internal `next` path.

**Adoption rule** (`adoptOrCreateCustomer`, used by sign-up *and* booking):
(1) row already bound to `userId` → update profile; (2) unclaimed row matching
normalized phone → adopt; (3) unclaimed row matching lowercased email → adopt;
(4) insert a fresh bound row. Adoption only ever touches rows with
`user_id IS NULL`, so it can never steal another account's orders.

**Booking** (`/book`)
1. Server component calls `getAccountSession()`; no user →
   `redirect("/account/login?next=/book")`.
2. Profile passed to `BookingForm` as `defaults` (prefill + "Booking as …").
3. `createOrderAction` re-validates, resolves the caller from the cookie session,
   then `adoptOrCreateCustomer(...)` for the owning `customerId`.
4. Inserts order → `order_items` (snapshotted `unit_price`) →
   `order_status_history` ("received") → notify.

**Order detail** (`/account/orders/[id]`) — `getOrderDetailForCustomer` returns
`null` unless `detail.customer.id === customerId`. Any non-owned id → `notFound()`.

### Admin

Files: `src/app/admin/(protected)/*`, `src/lib/actions/admin.ts`,
`src/lib/require-admin.ts`, `src/lib/queries.ts`.

- **Sign in** `/admin/login` → `getAdminSession()` verifies membership in
  `admins` (RLS scopes the read); pages redirect when absent.
- **Dashboard** (`/admin`) → `getAdminDashboard(session.supabase, { status, q,
  page, perPage })` → one RPC for the page of rows (with its exact total) and one
  for the stat counts. Counts apply the search but *not* the status filter, so a
  status chip narrows the table without moving the cards.
- **Status change** (`updateStatusAction`) advances or cancels, inserts an
  `order_status_history` row (`changed_by` = admin auth user), then notifies.
  Terminal states can't change again.
- **Services** manage the price list; edits apply to future bookings only.

---

## Testing

**Unit tests** (`npm test`) cover the pure logic — validation schemas, status
transitions, formatting, and email escaping. 41 tests, no network or database
required.

**Browser smoke test** (`npm run smoke -- <adminEmail> <adminPassword>`) drives
the real UI in headless Chrome through the full loop: sign up → book → dashboard
→ sign out → admin sign-in → search → advance status. Needs `npm run dev`
running, real keys in `.env.local`, and migrations applied.

Every smoke run leaves a live account and order behind. Clear them with
`npm run cleanup-smoke` (dry run first, then `-- --confirm`).

---

## Deploy to Vercel

Import the repo; add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL`, and `RESEND_API_KEY` /
`NOTIFICATIONS_FROM` if used, in Project → Settings → Environment Variables.
Push to `main` to deploy.

---

## Troubleshooting

- **Admin dashboard errors with "Could not load the dashboard."** Migration
  `0004` hasn't been applied — see the banner at the top of this file.
- **Pages say "database isn't connected".** `.env.local` keys are placeholders,
  or `src/lib/env.ts` rejects their format. Note that
  `NEXT_PUBLIC_SUPABASE_URL` must be the real project URL, not
  `https://your-project-ref.supabase.co`.
- **`npm run create-admin` fails.** Confirm the URL + service-role key are real
  and migration `0001` created `admins`.
- **Admin sign-in loops back to login.** The account isn't in `admins` — run
  `create-admin` for that email.
- **Sign-up or booking writes fail.** Most likely migration `0003`
  (`customers.user_id`) hasn't been run.
- **Smoke test fails after a code change.** It waits for network-idle plus a
  short settle before asserting (React hydration race). If a step goes flaky,
  follow the `gotoReady` + retry pattern already used in `scripts/smoke.mjs`.

## Known limits

- Supabase email confirmation is bypassed for self-sign-up
  (`email_confirm: true`). Before a public launch, switch to real verification.
- Admins visiting `/account` see the empty customer state unless they also have a
  `customers` row — acceptable.
- Phone-only customers can't be emailed (the attempt is logged); an SMS seam
  could be added in `notify.ts`.
- `npm audit` reports advisories in `postcss`, reachable only as a transitive
  dependency of `next`. Fixing them requires a Next 16 major upgrade — tracked in
  `docs/PROGRESS.md`, deliberately not done as a drive-by.
