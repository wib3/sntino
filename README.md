# Sntino Cleaners

A full-stack web app for a dry cleaning business — online booking, customer
order tracking, an admin dashboard, and email notifications on status changes.

**Stack:** Next.js 15 (App Router, React 19, TypeScript, Tailwind CSS v4) ·
**Supabase** (Postgres + Auth, with Row Level Security) · deployed to **Vercel**.
No separate backend server — all data access runs through Next.js server actions.

## Features

- **Public site** — Home, Services, Pricing, About, Contact.
- **Book a pickup** — name/phone/address, pickup date + time window, a dynamic
  garment list (per-item service + quantity) with a live price estimate, and
  special instructions. Returns a friendly order number like `SNT-2026-0001`.
- **Track an order** — enter **order number + phone** to see the status timeline
  (Received → Cleaning → Ready for pickup → Delivered) with timestamps. No
  account needed.
- **Admin dashboard** (`/admin`) — staff sign in with email/password
  (Supabase Auth), view incoming orders, filter by status, advance or cancel
  orders (each change records history + notifies the customer), and manage the
  service price list.
- **Notifications** — emailed to the customer when an order changes status. If
  `RESEND_API_KEY` is not set, it runs in *stub mode* and logs to the server
  console instead.
- **Row Level Security** — anonymous users get **no** direct table access. All
  public flows go through the server-only service-role client (guarded by
  validation in code); logged-in admins access data through RLS.

## Project layout

```
middleware.ts                      refreshes the auth session, guards /admin
supabase/migrations/0001_init.sql  schema + RLS + helpers
supabase/migrations/0002_seed_services.sql
scripts/create-admin.mjs           npm run create-admin -- email password
src/lib/
  site.ts             brand/business config (rename the business here)
  env.ts              env access + "is configured" checks
  supabase/           client / server / service-role clients
  queries.ts          server-only read helpers
  actions/            server actions (booking, admin)
  validators.ts       zod schemas
  notify.ts           email notification seam (Resend or stub)
  require-admin.ts    admin session guard
src/app/
  (site)/             public pages (Home, Services, Pricing, About, Contact, Book, Track)
  admin/              staff area (login + protected dashboard)
```

## Quick start (local dev, no database yet)

```bash
npm install
npm run dev
```

Open http://localhost:3000. Every page renders using **placeholder keys** — the
Services/Pricing pages show a curated menu and booking/tracking/admin explain
that the database isn't connected yet. That's expected until you do step 2.

## 1. Local dev with a live database

1. **Create a free Supabase project** at [supabase.com](https://supabase.com)
   (e.g. `sntino`).
2. **Run the migrations.** In the Supabase dashboard → **SQL Editor**, paste
   and run `supabase/migrations/0001_init.sql`, then `0002_seed_services.sql`
   (or, with the [Supabase CLI](https://supabase.com/docs/guides/cli):
   `supabase link` then `supabase db push`).
3. **Grab your keys.** Dashboard → **Project Settings → API**:
   - Project URL → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` public key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` key → `SUPABASE_SERVICE_ROLE_KEY` (keep secret!)
4. **Copy `.env.example` to `.env.local`** and paste the real values in place of
   the placeholders.
5. **Create your first admin** (Supabase Auth needs a password hash, so this is
   done with a script, not SQL):
   ```bash
   npm run create-admin -- "you@example.com" "a-strong-password"
   ```
6. Restart `npm run dev`, then sign in at
   http://localhost:3000/admin/login.

> **Auth settings:** because admins are created through the script (with the
> email pre-confirmed), you don't need to enable any public sign-up. In
> **Auth → Providers → Email**, leave email confirmation enabled or disabled —
> it only affects future self-sign-ups, which the app doesn't expose.

### What to try once connected

1. `/book` → place an order → note the returned order number.
2. `/track` → enter the order number + the phone used. Wrong phone → friendly
   "not found"; correct phone → the timeline.
3. `/admin` → sign in, open the order, click **Mark cleaning** → a history row
   is added and the console shows `[notification stub]` (or a real email once
   Resend is configured).
4. RLS check: in the Supabase **SQL Editor** run
   `select * from orders;` while signed out as `anon` is blocked — anon has no
   policy on any table.

## 2. Email notifications (optional)

The notification seam lives in `src/lib/notify.ts`. With no key it logs:

```
[notification stub] order SNT-2026-0001 → cleaning ...
```

To send real email:

1. Create a [Resend](https://resend.com) account and a project.
2. Add a verified sender (or use Resend's default `onboarding@resend.dev`).
3. Set in `.env.local`:
   ```
   RESEND_API_KEY=re_...
   NOTIFICATIONS_FROM=Sntino Cleaners <onboarding@resend.dev>
   ```
4. Status changes now email the customer. Customers without an email on file
   are skipped (with a console note).

> Only orders whose customer gave an email can be emailed; phone-only customers
> are logged. A future SMS provider (e.g. Twilio) could be added in `notify.ts`.

## 3. Deploy to Vercel

1. Push this folder to a GitHub/GitLab repo.
2. Go to [vercel.com](https://vercel.com) → **New Project** → import the repo.
   Vercel auto-detects Next.js.
3. Under **Environment Variables** add the same four values used in step 1
   (plus `RESEND_API_KEY` / `NOTIFICATIONS_FROM` if you set them):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
4. **Deploy.** Every push to the main branch redeploys automatically.

Your public site is at the Vercel URL; the staff dashboard is at
`/admin` (e.g. `https://your-app.vercel.app/admin`). If your Supabase project
is in a different region, no code changes are needed — only the keys.

## Renaming the business

Everywhere the brand appears is driven by `src/lib/site.ts` (`name`,
`tagline`, contact details, `defaultServices`). Edit that one file. The DB seed
(`0002_seed_services.sql`) only needs to match if you add services in the admin
panel and want a shared starting price list.

## Notes & decisions

- **No customer accounts.** Order status is checked with order number + phone
  to keep friction near zero for customers. Admin access is via Supabase Auth,
  gated by membership in the `admins` table.
- **Where does RLS live?** Public inserts/lookups (booking, tracking,
  services/pricing reads) run on the server through the service-role key, which
  bypasses RLS — that's why every public server action re-validates its input.
  Admin screens query through the logged-in user's session, so RLS is the
  backstop that scopes them to "admins only".
- Prices are snapshotted onto each order item at booking time, so editing a
  service later never rewrites old orders.

## Troubleshooting

- **Pages say "database isn't connected".** The keys in `.env.local` are still
  placeholders (or the format check in `src/lib/env.ts` rejects them). Fill in
  the real project URL and keys.
- **`npm run create-admin` fails.** Confirm the URL + service-role key are real
  and that migration `0001` created the `admins` table.
- **Admin sign-in loops back to the login page.** The account isn't in the
  `admins` table — run `npm run create-admin` again for that email.
