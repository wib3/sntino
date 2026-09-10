# Progress log

The living record of where the work stands. The [README](../README.md) describes
the app as it *is*; this file records how it got there, what is still open, and
why each open item is open.

**Last updated:** Sep 10, 2026

---

## Current state

`main` is green: `npx tsc --noEmit`, `npx eslint` and `npm test` (41 tests) all
pass. The customer loop (sign up → book → dashboard → order detail → timeline)
and the admin loop (stat cards → search → advance status → notify) are both
complete — and migration 0004 is applied and verified end-to-end.

### ✅ Migration 0004 applied and verified (Sep 10, 2026)

Applied in the Supabase SQL Editor (success, no rows — expected for DDL).
Verified two independent ways:

- **RPC probe (anon key):** both functions now return
  `42501 permission denied for function …` — they exist *and* `EXECUTE` is
  revoked from `anon`, exactly as 0004 specifies. Before the migration each
  returned `Could not find the function`.
- **Browser smoke test:** passed — the admin search step returned rows for the
  smoke order number (`SNT-2026-0016`) from the dashboard and advanced it to
  `cleaning`. Residue cleaned with `cleanup-smoke -- --confirm`; verified zero
  smoke rows remain.

---

## Sep 10, 2026 — this session

### 1. Migration 0004 applied and verified — ✅ done

See "Current state" above. The blocking action is cleared: the RPC probe and the
browser smoke test both confirm the functions are live and permission-locked.

### 2. Browser smoke test re-run — ✅ done

Ran green (`npm run smoke`): sign up → book `SNT-2026-0016` → dashboard → admin
sign-in → search by order number → advance to `cleaning`. The search step opens
the order from the search results, exercising `admin_search_orders` through the
real UI. Cleanup re-ran and verified zero smoke rows remain.

`/tmp/smoke-admin.env` was recreated (the note of `smoke-admin@example.com`'s
password had been lost). The password was reset via
`auth.admin.updateUserById`; the account itself was untouched.

### 3. Shell PATH fix — ✅ done

Node.js (22.14.0 in `~/.local/node`) was previously added to `~/.zshrc`, which
only loads in interactive shells. Non-interactive shells — cron, IDE tasks, and
this agent's shell — couldn't see `node`/`npm`. Moved both PATH exports
(`~/.local/bin` and `~/.local/node/bin`) into `~/.zshenv` (sourced by every zsh,
including non-interactive), with dedupe guards, and pointed `~/.zshrc` at them.
Verified in interactive, non-interactive and nested shells. README updated.

---

## Sep 9, 2026 — this session

### 1. Smoke-test data cleanup — ✅ done

The previous session left 31 rows of smoke-test residue. New script
`scripts/cleanup-smoke-data.mjs` (`npm run cleanup-smoke`).

Deleted, in FK-safe order (`order_items` and `order_status_history` cascade from
`orders.id`):

| | Count | Detail |
|---|---|---|
| Orders | 12 | `SNT-2026-0003` … `SNT-2026-0014` |
| Customers | 12 | 6 guest-era (`user_id NULL`) + 6 linked |
| Auth users | 7 | 6 linked + the `smoke.1809444` orphan |

Verified afterwards: 3 orders and 2 customers remain (both "Wealth Ibe"), and
both admins (`ohealumeibewealth@gmail.com`, `smoke-admin@example.com`) still
exist. Re-running discovery reports zero smoke rows.

**Design decisions, and why:**

- **Discovery by pattern, not a hardcoded list.** The previous session recorded
  the exact 12 order numbers, but its own next-steps said to re-verify scope
  first. A stale list would miss newer rows and could name ids that had since
  been reused. The script re-discovers every run and matches
  `^smoke\.\d+@example\.com$`, plus `full_name = 'Smoke Test'` with a `555`
  phone to catch guest-era rows written before 0003 added `customers.user_id`.
- **Dry run by default.** `--confirm` is required to delete anything.
- **Keep-list enforced in code.** `KEEP_EMAILS` drops protected addresses from
  the deletion set regardless of what a pattern matched, and admins are
  additionally excluded by looking up `public.admins` at runtime — deleting an
  admin's auth user would cascade-delete its `admins` row.
- **`order_no_seq` is never reset,** so numbering stays monotonic. The next
  booking is `SNT-2026-0015`.

**One correction to the earlier record:** the previous session listed
`e2etest@example.com` as an auth user to preserve. It was already absent before
this cleanup ran — the script's pattern provably cannot match that address, so
it was removed at some earlier point, not by this run.

### 2. Admin search moved into Postgres — ✅ code done, migration applied

**Why.** The dashboard fetched the most recent ~1,000 orders and filtered and
counted them in JavaScript. That meant orders past the window were invisible to
name/phone search, stat-card counts were counts *of the window* rather than of
the table, and a separate whole-table `order_no` lookup had to be merged back in
by hand — the merge that caused the `0db2657` bug last session.

**What landed.** `supabase/migrations/0004_admin_search.sql` adds:

- `pg_trgm` plus trigram GIN indexes on `orders.order_no`,
  `customers.full_name`, `customers.phone`, and a `created_at desc` btree index
  for the default ordering.
- `like_escape(text)` so a search term containing `%` or `_` is matched
  literally instead of acting as a wildcard.
- `admin_search_orders(p_q, p_status, p_limit, p_offset)` — one page of rows
  with the customer joined, the per-order item count, and `total_count` via
  `count(*) over ()`, so the page and its pagination total come back in a single
  round trip.
- `admin_order_stats(p_q, p_tz)` — per-status counts, `new_today` and `total`.

**Security.** Both functions are `SECURITY INVOKER` (the default), so the
admin-only RLS policies from 0001 still apply — a non-admin caller gets zero
rows rather than data. `EXECUTE` is revoked from `public`/`anon`. **Do not
convert them to `SECURITY DEFINER` without adding an `is_admin()` guard.**

**Application side.** `getAdminDashboard` now takes `page`/`perPage` and returns
`{ rows, byStatus, newToday, total, page, totalPages }`. Deleted:
`DASHBOARD_WINDOW`, `DEEP_LOOKUP_LIMIT`, `escapeLike`, `matchesQuery`,
`isToday`, `deepOrderNoLookup`, the exact-match fallback, and
`getOrderItemCounts` (item counts now come inline from the RPC, removing a
second query per page). The dashboard page does real server-side pagination and
its "covers the most recent 1,000 orders" footnote is gone, since it is no
longer true.

**Two behaviour changes worth knowing:**

- *"New today" is now timezone-explicit.* It used to use the Node server's local
  timezone. `site.timezone` (`America/Chicago`) is passed to the RPC — change it
  there if the shop moves.
- *An out-of-range page self-corrects.* A stale `?page=99` link used to render an
  empty table; it now re-fetches the last real page.

### 3. Hardening — ✅ done

- **HTML injection in `notify.ts` (real bug).** `customerName` comes straight
  off the sign-up and booking forms and was interpolated unescaped into the HTML
  email body — a customer named `<img src=x onerror=…>` would inject markup into
  every notification about their order. Added `escapeHtml` and applied it to
  every interpolated value. Covered by `tests/notify.test.ts`.
- **Hardcoded URLs.** Emails linked to `https://sntino.example.com/account`, a
  domain that isn't the app. Now built from `NEXT_PUBLIC_SITE_URL`
  (`env.siteUrl`, trailing slashes trimmed).

### 4. Test suite — ✅ done

Vitest, 41 tests in `tests/`, no network or database needed:

| File | Covers |
|---|---|
| `validators.test.ts` | phone normalization, booking + account schemas, blank-email preprocessing, quantity and list bounds |
| `status.test.ts` | transition order, terminal states, no cycles, label/colour coverage of every DB status, the admin transition rule |
| `notify.test.ts` | `escapeHtml` — script tags, `onerror` payloads, escape ordering |
| `format.test.ts` | money and phone formatting, null handling |

`status.test.ts` restates `allowedTargets` locally because
`src/lib/actions/admin.ts` is `"use server"` — every export there must be a
server action, so the helper cannot be exported for testing. If that rule
changes, import it directly instead.

### 5. Environment and toolchain

- The dev machine had **no Node.js at all** and no `node_modules`; `.env.local`
  was also missing (it is gitignored and had not survived). Installed Node
  22.14.0 into `~/.local/node` (no root needed) and appended it to `~/.zshrc`.
  The README documents this. (Sep 10: the PATH export was moved to `~/.zshenv`
  so non-interactive shells see `node` too — see the Sep 10 session notes.)
- `.env.local` was reconstructed from the keys you supplied. Its
  `NEXT_PUBLIC_SUPABASE_URL` had been left as the placeholder while the two JWTs
  were real, which made every script fail the credential guard; set to
  `https://xbtlasafoupyqqohpvot.supabase.co` (the `ref` claim inside the keys).

> ### 🔐 Secret-handling incident — resolved, but worth reading
>
> Twice this session the real anon and `service_role` keys were pasted into
> **`.env.example`**, which *is* tracked by git (`.gitignore` allowlists it with
> `!.env.example`) and pushes to a public GitHub repo. The `service_role` key
> bypasses RLS entirely.
>
> Caught before any commit — `git log -S` confirmed the keys were never in
> history, so **no rotation was required**. The values were moved to
> `.env.local` (gitignored) and `.env.example` restored to placeholders; a
> `git grep` for JWT-shaped strings across all tracked files comes back clean.
>
> The keys were, however, pasted into a chat transcript. If that transcript is
> retained anywhere you don't control, **rotate the service-role key** in
> Supabase → Settings → API. Put real values only in `.env.local`.

---

## Open work

### Next up

All three items from the previous entry are done (Sep 10): 0004 applied and
verified, smoke test re-run green, and `/tmp/smoke-admin.env` recreated. The
only open work is the Deferred list below.

### Deferred, with reasons

- **Rate limiting on sign-up and booking.** Both are unauthenticated-ish public
  writes with no throttle, so they can be scripted. Not done here because a
  correct fix needs a shared store (the app is serverless on Vercel, so
  in-memory counters don't hold), which is a design decision rather than a
  cleanup.
- **Real email verification.** Sign-up uses `email_confirm: true`, so addresses
  are unverified. Switching this on needs Resend wired up first, and it changes
  the sign-up UX — worth doing deliberately before a public launch.
- **`postcss` advisories.** `npm audit` reports 1 high + moderates, all
  transitive through `next`'s bundled `postcss`. The only fix `npm audit`
  offers is `next@16`, a major upgrade. Not appropriate as a drive-by during a
  refactor; schedule it on its own.
- **`SiteHeader` auth state is cookie-presence only.** `hasAuthCookie()` checks
  for a `*-auth-token` cookie without validating it, so an expired session can
  briefly render "My orders" for a signed-out visitor. Cheap and deliberate (it
  avoids a network call on every public page render); worth revisiting only if
  it causes confusion.

---

## Earlier history

### Checkpoints 1–4 (Sep 7–8, 2026)

| # | Scope | Commit |
|---|-------|--------|
| 1 | Migration 0003, customer data layer, account auth pages/actions, middleware, header/nav, remove the phone-track feature | `b096267` |
| 2 | Booking gated to accounts; `createOrderAction` resolves the session user via `adoptOrCreateCustomer`; BookingForm prefill | `fb4253b` |
| 3 | Admin dashboard: stat cards, search, pagination (the JS-window implementation this session replaced) | `b2e9944` |
| 4 | Rewrite `scripts/smoke.mjs` to the account flow; ran green twice | `099e1b7` |

`0db2657` then fixed a real admin-search bug the smoke test uncovered: in
`getAdminDashboard`, the search merge pre-seeded a dedupe set with the current
window rows and then skipped those same rows, so searching a *recent* order
number rendered "No orders found" while the stat cards still counted it. That
merge no longer exists — migration 0004 removed the whole code path.

### Project conventions

- Push to GitHub after each meaningful checkpoint.
- Keep this file current at every push, so a fresh session can resume from it
  even with no chat history.
- Never commit `.env.local`, and never put real values in `.env.example`.
- Schema changes go in `supabase/migrations/000N_*.sql` and are pasted into the
  Supabase SQL Editor by hand — DDL cannot run from the app.
