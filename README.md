# Sntino Cleaners

A full-stack web app for a dry cleaning business — **customer accounts**, online
booking, an order dashboard, an admin dashboard, and email notifications on
status changes.

**Stack:** Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4) ·
**Supabase** (Postgres + Auth, with Row Level Security) · deployable to
**Vercel**. No separate backend — data access runs through Next.js server
actions / server components.

> ## ✅ Accounts + order dashboard + admin cleanup — fully shipped
>
> All four checkpoints are committed and pushed to `origin/main`:
> `b096267` (customer accounts), `fb4253b` (account-gated booking),
> `b2e9944` (admin stat cards + search + pagination), and `099e1b7`
> (smoke-test rewrite) — with the smoke test run **green twice** on a live
> stack. Migration **`0003`** is applied. `0db2657` (after the checkpoint)
> fixes a real admin-search bug the smoke uncovered — searching a recent
> order number showed "No orders found" because the merge dropped in-window
> matches; see *Where the work stands* below. The checkpoint table below is
> the record of where the work stands.
>
> **Live document:** the sections below are updated at **every push**, so the
> README always records where the work stands and what to do next (a fresh
> Claude session can pick up from here even if the chat history is lost). If you
> open this README and the status above doesn't match the latest commits, the
> reminder was skipped — refresh it before anything else.

---

## Features

- **Public site** — Home, Services, Pricing, About, Contact.
- **Customer accounts** (`/account/signup`) — email + password, no email
  provider needed (auth user is created pre-confirmed via the service role).
  Signing up with a phone (or email) used on past guest orders **adopts those
  orders** onto the account.
- **Book a pickup** (`/book`, **requires sign-in**) — name/phone/address are
  prefilled from the account profile, dynamic garment list (per-item service +
  quantity) with a live price estimate, pickup date + window, special
  instructions. Returns a friendly order number like `SNT-2026-0001`. The order
  is attached to the signed-in customer and syncs their profile.
- **My orders** (`/account`) — each account's dashboard: list of orders with a
  status chip (Received → Cleaning → Ready for pickup → Delivered) and a detail
  page with the full status timeline. Ownership is enforced server-side.
- **Admin dashboard** (`/admin`) — staff sign in with Supabase Auth; stat cards
  (New today / by status), **search** by order no / customer name / phone,
  **status filter chips**, **pagination**, advance or cancel orders (records
  history + notifies the customer), and manage the service price list.
- **Notifications** — emailed to the customer on status change via Resend; in
  *stub mode* (no `RESEND_API_KEY`) it logs to the server console.
- **Security model** — RLS is **admin-only** (`is_admin()`); anonymous users get
  no direct table access. Every public/customer flow runs through the server-only
  **service-role** client with access guarded by validation in code (customer
  reads are ownership-checked by `user_id`). See [Security model](#security-model).

---

## Resume map — for restarting work after an interruption

**Goal in one line.** Replace the old "track by phone" experience with:
customers sign up, every booking requires an account, orders appear on the
customer's dashboard, and admins get stat cards + search + pagination.

The full approved plan (with every decision) lives at
`/home/student/.claude/plans/wise-squishing-boole.md`.

### Checkpoint status

| # | Scope | Commit (pushed to `origin/main`) | Status |
|---|-------|----------------------------------|--------|
| 1 | Migration 0003, customer data layer, account auth pages/actions, middleware, header/nav, **remove phone-track feature** | `b096267` | ✅ done |
| 2 | Booking gated to accounts (`/book` redirects guests), `createOrderAction` resolves the session user via `adoptOrCreateCustomer`, BookingForm prefill + "Booking as…" | `fb4253b` | ✅ done |
| 3 | Admin dashboard: **stat cards + search + pagination** | `b2e9944` | ✅ done |
| 4 | Rewrite `scripts/smoke.mjs` to the account flow; run green twice | `099e1b7` | ✅ done — ran green twice |

> **Project conventions that govern every commit**
> - **Push to GitHub after every checkpoint commit** (remote `git@…wib3/sntino.git`).
> - **Keep this README current at every push.** Before each checkpoint commit,
>   update the checkpoint table, the status banner and the "next" steps below so
>   the README always says where the work is and what to do next. Commit the
>   README refresh alongside (or just before) the checkpoint so the two never
>   disagree.
> - Commit messages are **plain** — never append a `Co-Authored-By:` trailer.
> - **Never commit** `.env.local` (contains `SUPABASE_SERVICE_ROLE_KEY` + anon key).
>   The GitHub PAT lives in git's credential store (`~/.git-credentials`), never
>   in files or commit messages.
> - **DDL cannot run from the app.** Schema changes go in
>   `supabase/migrations/000N_*.sql` and are pasted into the Supabase **SQL
>   Editor** by hand. `0003` adds `customers.user_id` — it **must be applied
>   before** runtime testing of sign-up / booking writes.

### Where the work stands — Sep 8, 2026

Everything is committed and pushed; `HEAD` is `0db2657`, tree clean.

- **Smoke test is genuinely green (no fallback).** After the checkpoint-4 runs
  I dug into why the smoke's admin-search step always used its detail-URL
  fallback and it surfaced a real bug: in `getAdminDashboard` the search merge
  pre-seeded a dedupe set with the current window rows and then skipped those
  same rows — so searching by a **recent** order number rendered *No orders
  found* (the stat cards still counted it, which is the tell). Fixed in
  `0db2657` (`src/lib/queries.ts`): window rows are kept, only genuinely-new
  deep-lookup rows are appended. The smoke's step 5 waits for the client-side
  route to the order detail page and now **opens the order from the real
  search results** — ran green twice after the fix (SNT-2026-0013 / 0014),
  `… opened order from the search results` in both logs.
- **Smoke-test data cleanup — in progress.** Every smoke run leaves a live
  account + order behind. A read-only discovery (service-role client) found
  the full scope: **12 orders** SNT-2026-0003…0014, **12 `customers` rows**
  (full_name "Smoke Test", phones `555…`, emails `smoke.<7 digits>@example.com`
  — 6 guest-era with `user_id NULL`, 6 linked to auth users), and **7 auth
  users** in that email pattern (6 linked + 1 orphaned by the failed sign-up
  before `0003` was applied). **Out of scope — keep:** the two "Wealth Ibe"
  customer rows, the `e2etest@example.com` auth user, and both admins
  (`smoke-admin@example.com`, the throwaway used by smoke runs — credentials
  live in `/tmp/smoke-admin.env` on the dev machine — and the real
  `ohealumeibewealth@gmail.com`). Deleting an admin's auth user cascades its
  `admins` row, so auth deletion targets only the `smoke.<digits>` set.
- **Next steps (for whoever resumes):** 1) re-run the read-only discovery to
  confirm the scope hasn't drifted; 2) execute the validated cleanup — delete
  the 12 orders (`order_items` + `order_status_history` cascade from
  `orders.id`), then the 12 customers, then the 7 auth users via
  `supabase.auth.admin.deleteUser(uid)`; 3) verify zero `smoke.*@example.com`
  rows remain in customers/orders/auth and both admins still sign in;
  4) update this bullet to *done*. Do **not** reset `order_no_seq` — the next
  booking keeps numbering at SNT-2026-0015.

### Checkpoint 3 — what landed

`src/lib/queries.ts` replaced `listOrders` with
`getAdminDashboard(supabase, { status, q })`, which fetches the most recent
~1,000 orders once (customer embedded, no items) and returns
`{ rows, byStatus, newToday }`. Search narrows by order no / customer name /
phone (case-insensitive; phone matches on digits, so a formatted number still
hits); order-no matches **older than the window** are pulled in via an extra
whole-table `ilike` lookup (plus an exact-match fallback) and merged, so typing
a number always finds it. Stat counts come from the search-narrowed pool, so
they stay stable while a status chip narrows the table below. Per-page item
counts are fetched separately by the page via `getOrderItemCounts`.

`src/app/admin/(protected)/page.tsx` renders the stat-card grid (New today +
Received / Cleaning / Ready for pickup / Delivered), a GET search form that
keeps the active status chip via a hidden input, status filter chips that keep
the search term, pagination (`PER_PAGE = 25`, prev/next links preserve `q` +
`status`), a "Showing x–y of z" line, and distinct empty states for an empty
database vs. no search/filter matches. Verified with `npx tsc --noEmit` and
`eslint` — both clean.

### Checkpoint 4 — what landed

`scripts/smoke.mjs` now walks the **account flow** end to end with two personas,
driving the real UI (pushed in `099e1b7`):

1. Sign up a **fresh** customer through the UI at `/account/signup` — unique
   `555…` phone + `smoke.<ts>@example.com` email per run → lands on `/account`
   and asserts the empty "No orders yet" state.
2. Book a pickup at `/book` (profile prefilled, "Booking as…" banner), then
   capture the order number (`SNT-…`) from the success screen.
3. Navigate `/account` and assert the new order card shows with a "Received"
   chip.
4. Sign the customer out (the `/account` dashboard's **Sign out** button, which
   redirects to `/`), sign in as **admin** at `/admin/login`, **use the search
   box** (`input[name="q"]` + Search) to find the order by number, open it from
   the results, advance via **Mark cleaning**, and assert the
   `updated to "cleaning"` flash. Since `0db2657` the search results row
   renders reliably and this path is exercised for real; the fallback to the
   order's detail URL (resolved with the service-role key from `.env.local`,
   as `create-admin.mjs` does) remains only as a headless safety net.
5. Exit 0 when every step passes; on failure it prints the failing page URL and
   tail text before exiting 1.

New helpers: `typeInto` (React-controlled inputs via the native value setter +
`input` event), `clickButton` / `clickAnchor` by visible text, `waitForPath` /
`waitForText` / `waitForAnchor`, and the `gotoReady` hydration wait. Every
selector and label was checked against the current components — signup / booking
/ admin login field ids, the "Afternoon" pickup-window option (resolved at
runtime so the en dash can't drift), the chip text, and the Mark-cleaning button
+ flash string. `node --check scripts/smoke.mjs` passes.

**Verified** — ran green twice against a live stack (dev server + migration
`0003` applied + real `.env.local` keys + system Chrome) on **Sep 8, 2026**:
each run exited 0 with `SMOKE TEST PASSED — SNT-… created & advanced.`
Checkpoint 4 is done; this section and the table above are the record.

### Runtime verification checklist

1. Apply `0003_customer_accounts.sql` in the Supabase SQL editor.
2. `npm run build` passes (type-check + lint clean).
3. Guided browser pass: sign up → empty dashboard → book → order appears with
   "Received" → sign out → admin sign in → stat cards show it → search by order
   no finds it → advance to Cleaning → sign back in as customer → dashboard +
   timeline show "Cleaning".
4. Smoke twice green (checkpoint 4).

### Environment & commands

`.env.local` (gitignored) holds the real values for:
`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY` (secret), plus optional `RESEND_API_KEY` /
`NOTIFICATIONS_FROM`. Supabase project: `xbtlasafoupyqqohpvot`.

```bash
npm run dev                                     # dev server on :3000 (turbopack)
npm run build                                   # production build (type-check + lint)
npx tsc --noEmit                                # type-check only (fast)
npm run create-admin -- "email" "password"      # staff account (pre-confirmed)
npm run smoke -- <adminEmail> <adminPassword>   # browser smoke (needs `npm run dev` running)
```

---

## Architecture & security model

- **One Supabase Auth pool** for staff and customers. Roles are *membership
  rows*, not auth roles: staff are rows in `public.admins`; customers are
  `public.customers` rows that gain a `user_id → auth.users` link (migration
  0003). `/account` is gated by middleware (any auth user) then resolved to the
  `customers` row server-side.
- **No RLS for customers.** RLS stays admin-only (`is_admin()` via a SECURITY
  DEFINER helper). All customer/public flows use the **service-role client**
  (`src/lib/supabase/admin.ts`, `getAdminClient()`) with access guarded in code:
  - booking → session user from the cookie, then order attached by the resolved
    `customers` row;
  - order reads → explicit `user_id` ownership match before returning data;
  - sign-up → `auth.admin.createUser({ email_confirm: true })` (same pattern as
    `scripts/create-admin.mjs`), so self-sign-up works before Resend is wired.
- **Two Supabase clients**: `src/lib/supabase/server.ts` `createClient()` = the
  cookie-session SSR client (refreshes session, runs under RLS) for admin reads,
  auth state and actions; `src/lib/supabase/admin.ts` = the service-role client
  (bypasses RLS, **server-only**) for everything a customer does. A
  `*-auth-token` cookie presence check in `hasAuthCookie()` gives the public
  header cheap auth state without a network call.
- Prices are **snapshotted onto each order item** at booking time, so editing a
  service later never rewrites old orders.
- Admin dashboard reads are deliberately bounded to the most recent ~1,000
  orders (PostgREST's default row cap) and reduced in JS — fine at a cleaners'
  scale; the page labels the count accordingly and order-number search reaches
  older rows via the deep lookup.

### Database

Migrations (apply by pasting each file into the Supabase SQL editor):

- `0001_init.sql` — schema (services, customers, orders, order_items,
  order_status_history, admins), RLS + `is_admin()`.
- `0002_seed_services.sql` — curated service price list.
- `0003_customer_accounts.sql` — adds `customers.user_id` (FK to `auth.users`,
  `on delete set null`) + a partial unique index on non-null `user_id`. Legacy
  guest rows keep `user_id NULL` (harmless orphans).

---

## Customer-account flow map

Files: `src/lib/customer.ts`, `src/lib/require-customer.ts`,
`src/lib/actions/account.ts`, `src/components/account/*`,
`src/app/(site)/account/*`, parts of `src/lib/actions/booking.ts`,
`src/components/BookingForm.tsx`, `src/app/(site)/book/page.tsx`,
`middleware.ts`, `src/components/SiteHeader.tsx`.

**Sign up** (`/account/signup` → `SignupForm` → `signupAction`)
1. Validate `accountSchema` (name, email, normalized phone, password ≥ 8).
2. Service-role `auth.admin.createUser({ email, password, email_confirm: true })`.
   A 409 → "An account with that email already exists — sign in instead."
3. `adoptOrCreateCustomer(userId, { full_name, phoneKey, email })` links past
   orders and creates the `customers` row.
4. Sign the cookie session in (`signInWithPassword`) → redirect to `next`
   (validated internal path; from `/book` the visitor returns there).

**Booking** (`/book` page gates first)
1. Server component calls `getAccountSession()`; no user →
   `redirect("/account/login?next=/book")`.
2. Passes the customer profile to `BookingForm` as `defaults` (prefilled
   contact + "Booking as {name} · My orders" banner).
3. `createOrderAction` re-validates `bookingSchema`, resolves the caller with the
   cookie session (`auth.getUser()`; none → "Please sign in to book."), then
   `adoptOrCreateCustomer(user.id, { full_name, phoneKey, email, address })` to
   get the owning `customerId` (updates the profile; adopts an unclaimed
   phone/email row if the account has none yet).
4. Inserts order → `order_items` (snapshotted `unit_price`) →
   `order_status_history` ("received", "Order placed online") → notify stub.
   Success screen links to `/account`.

**Adoption rule** (`adoptOrCreateCustomer`, used by sign-up AND booking):
(1) row already bound to `userId` → update profile; (2) unclaimed row matching
normalized phone → adopt; (3) unclaimed row matching lowercased email → adopt;
(4) insert a fresh bound row. Adoption only ever touches rows with `user_id IS
NULL`, so it never steals another account's orders.

**Dashboard** (`/account`, `requireAccountSession`)
- Session user from cookie → `getCustomerForUser(user.id)` → orders via
  `listOrdersForCustomer(customer.id)` (newest first). No `customers` row yet →
  the empty "No orders yet — book a pickup" state.

**Order detail** (`/account/orders/[id]`)
- `getOrderDetailForCustomer(orderId, customerId)` reuses the shared
  `loadOrderDetail` then returns `null` unless `detail.customer.id ===
  customerId` (ownership enforced in code). Renders `StatusTimeline` +
  garments + totals. Any non-owned id → `notFound()`.

**Header / middleware**
- `middleware.ts` matcher `["/admin/:path*", "/account/:path*"]`; refreshes the
  session cookie, redirects unauthenticated visitors (open paths:
  `/admin/login`, `/account/login`, `/account/signup`) with a `?next=` echo.
- `SiteHeader` is async and uses `hasAuthCookie()`: signed in → "My orders";
  signed out → "Sign in". Track-order nav is gone everywhere (footer, home CTA,
  notify copy, booking success text all point at `/account`).

---

## Admin flow map

Files: `src/app/admin/(protected)/page.tsx`, `src/lib/actions/admin.ts`,
`src/app/admin/(protected)/orders/[id]/page.tsx`, `src/lib/require-admin.ts`,
`src/app/admin/(protected)/services/*`, `src/lib/queries.ts`.

- **Sign in** `/admin/login` → `getAdminSession()` verifies membership in
  `admins` (RLS scopes the admin's own reads); pages redirect when absent.
- **Dashboard** (`/admin`) → `getAdminDashboard(session.supabase, { status, q })`
  (windowed; see checkpoint 3 notes) → stat cards (New today, Received,
  Cleaning, Ready, Delivered) → chips with per-status counts → search form +
  filter → paginated table (`PER_PAGE = 25`, item counts fetched only for the
  page's ids). Order number → `/admin/orders/[id]`.
- **Status change** (`updateStatusAction` on the detail page) advances/cancels,
  inserts an `order_status_history` row (`changed_by` = admin auth user), then
  calls `notifyStatusChange`. Terminal states can't change again.
- **Services** manage the price list (rows live in `services`; edits apply to
  future bookings only, since prices are snapshotted).

**Notifications** (`src/lib/notify.ts`) — Resend if `RESEND_API_KEY` is set,
otherwise a `[notification stub]` server log line. Copy points customers to
`/account`, not `/track`.

---

## Setup & run (new machine)

1. `npm install`, then `npm run dev`.
2. Supabase keys in `.env.local` (see Environment & commands above).
3. Apply migrations `0001`, `0002`, **and `0003`** in the SQL Editor.
4. `npm run create-admin -- "you@example.com" "a-strong-password"`.
5. Sign in at `/admin/login`; customer sign-up is live at `/account/signup`.

**Try the full loop:** sign up at `/account/signup` → book at `/book` → watch
`/account` → sign out → admin at `/admin/login` → search the order → advance its
status → sign back in as the customer and see the timeline update.

### Deploy to Vercel

Import the repo; add the four env vars (`NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, and
`RESEND_API_KEY` / `NOTIFICATIONS_FROM` if used) in Project → Settings →
Environment Variables; push to `main` to deploy. Public site + `/admin`.

### Known limits / future notes

- Admin stat cards & the recent-orders table cover the most recent ~1,000
  orders (counts are reduced from that window). Search by order number reaches
  older orders.
- Supabase email confirmation is bypassed for self-sign-up (`email_confirm:
  true`). Before a public launch, switch to real verification (needs Resend).
- Admins who visit `/account` see the empty customer state unless they also have
  a `customers` row — acceptable.
- Phone-only customers can't be emailed (logged); an SMS seam could be added in
  `notify.ts`.

## Troubleshooting

- **Pages say "database isn't connected".** `.env.local` keys are placeholders,
  or `src/lib/env.ts` rejects their format. Fill in real values.
- **`npm run create-admin` fails.** Confirm URL + service-role key are real and
  migration `0001` created `admins`.
- **Admin sign-in loops back to login.** The account isn't in `admins` — run
  `create-admin` again for that email.
- **Sign-up/booking writes fail or 500.** Most likely migration `0003`
  (`customers.user_id`) hasn't been run in the SQL Editor.
- **Smoke test fails after a code change.** It waits for network-idle + a short
  settle before asserting (React hydration race). If a step goes flaky, follow
  the same `gotoReady` + retry pattern used elsewhere in `scripts/smoke.mjs`.
