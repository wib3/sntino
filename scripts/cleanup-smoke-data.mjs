#!/usr/bin/env node
/**
 * Remove the rows left behind by `scripts/smoke.mjs` runs.
 *
 *   node scripts/cleanup-smoke-data.mjs            # dry run — prints, deletes nothing
 *   node scripts/cleanup-smoke-data.mjs --confirm  # actually deletes
 *   node scripts/cleanup-smoke-data.mjs --json     # machine-readable discovery
 *
 * Every smoke run signs up a throwaway customer and books an order, so the live
 * database accumulates `Smoke Test` customers, their orders and their auth
 * users. This deletes exactly those, in FK-safe order:
 *
 *   orders  →  customers  →  auth users
 *
 * (`order_items` and `order_status_history` cascade from `orders.id`, so they
 * need no explicit pass — see 0001_init.sql.)
 *
 * Scope is DISCOVERED each run, never hardcoded: a stale list from a previous
 * session would miss newer smoke rows and — worse — could name ids that have
 * since been reused. Identification is deliberately narrow:
 *
 *   - auth users  : email matches ^smoke\.\d+@example\.com$
 *   - customers   : that same email pattern, or full_name 'Smoke Test' with a
 *                   555-prefixed phone (catches the guest-era rows written
 *                   before 0003 added customers.user_id)
 *   - orders      : belong to one of those customers
 *
 * KEEP_EMAILS below is a hard backstop: any row whose email is on that list is
 * dropped from the deletion set no matter what else matched. Admin auth users
 * are additionally protected by looking up `public.admins` at runtime, because
 * deleting an admin's auth user would cascade-delete its admins row.
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the
 * environment or .env.local (Node doesn't load that file itself), same as
 * create-admin.mjs.
 *
 * NOTE: `order_no_seq` is intentionally never reset — order numbers stay
 * monotonic so a future booking can't reuse a retired number.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

/* --------------------------------- config --------------------------------- */

/** Emails that must survive cleanup no matter what a pattern matches. */
const KEEP_EMAILS = [
  "smoke-admin@example.com", // throwaway admin the smoke test signs in as
  "ohealumeibewealth@gmail.com", // the real admin
  "e2etest@example.com", // older manual test account, kept deliberately
].map((e) => e.toLowerCase());

/** Smoke identities: `smoke.<digits>@example.com`. */
const SMOKE_EMAIL_RE = /^smoke\.\d+@example\.com$/i;

/** Guest-era smoke rows predate the email link — match name + 555 phone. */
const SMOKE_NAME = "Smoke Test";
const SMOKE_PHONE_PREFIX = "555";

const args = new Set(process.argv.slice(2));
const CONFIRM = args.has("--confirm");
const AS_JSON = args.has("--json");

/* ------------------------------- env loading ------------------------------ */

function loadDotEnv(path) {
  try {
    const out = {};
    for (const line of readFileSync(path, "utf8").split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const eq = t.indexOf("=");
      if (eq === -1) continue;
      out[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
    }
    return out;
  } catch {
    return {};
  }
}

const fileEnv = loadDotEnv(".env.local");
const url =
  process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY;

if (!url || url.includes("your-project") || !serviceKey || serviceKey.startsWith("your-")) {
  console.error(
    "Supabase credentials are missing or still placeholders.\n" +
      "Put your real NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local first."
  );
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

/* -------------------------------- helpers -------------------------------- */

const lc = (s) => (s ?? "").toLowerCase();
const isKept = (email) => KEEP_EMAILS.includes(lc(email));

function isSmokeEmail(email) {
  return SMOKE_EMAIL_RE.test((email ?? "").trim());
}

/** A customer row counts as smoke residue if it is clearly a test identity. */
function isSmokeCustomer(row) {
  if (isKept(row.email)) return false;
  if (isSmokeEmail(row.email)) return true;
  // Guest-era rows: no smoke email, but the smoke persona's name + 555 phone.
  const digits = (row.phone ?? "").replace(/\D/g, "");
  return row.full_name === SMOKE_NAME && digits.startsWith(SMOKE_PHONE_PREFIX);
}

/** Page through auth users (listUsers is capped per page). */
async function listAllAuthUsers() {
  const users = [];
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 200,
    });
    if (error) throw new Error(`Could not list auth users: ${error.message}`);
    const batch = data?.users ?? [];
    users.push(...batch);
    if (batch.length < 200) break;
  }
  return users;
}

function heading(text) {
  if (AS_JSON) return;
  console.log(`\n${text}\n${"-".repeat(text.length)}`);
}

/* ------------------------------- discovery ------------------------------- */

async function discover() {
  // Customers — fetch all and classify in JS, so both the email-linked and the
  // guest-era rows are caught by one pass.
  const { data: allCustomers, error: custErr } = await supabase
    .from("customers")
    .select("id, full_name, phone, email, user_id, created_at")
    .order("created_at", { ascending: true });
  if (custErr) throw new Error(`Could not read customers: ${custErr.message}`);

  const customers = (allCustomers ?? []).filter(isSmokeCustomer);
  const customerIds = customers.map((c) => c.id);

  // Orders belonging to those customers.
  let orders = [];
  if (customerIds.length > 0) {
    const { data, error } = await supabase
      .from("orders")
      .select("id, order_no, status, customer_id, created_at")
      .in("customer_id", customerIds)
      .order("created_at", { ascending: true });
    if (error) throw new Error(`Could not read orders: ${error.message}`);
    orders = data ?? [];
  }

  // Auth users with a smoke email — minus anything on the keep list, minus any
  // user that is an admin (deleting them would cascade their admins row).
  const { data: adminRows, error: adminErr } = await supabase
    .from("admins")
    .select("user_id, email");
  if (adminErr) throw new Error(`Could not read admins: ${adminErr.message}`);
  const adminIds = new Set((adminRows ?? []).map((a) => a.user_id));

  const authUsers = (await listAllAuthUsers()).filter(
    (u) => isSmokeEmail(u.email) && !isKept(u.email) && !adminIds.has(u.id)
  );

  return { customers, orders, authUsers, admins: adminRows ?? [] };
}

/* -------------------------------- reporting ------------------------------- */

function report({ customers, orders, authUsers, admins }) {
  if (AS_JSON) {
    console.log(
      JSON.stringify(
        {
          orders: orders.map((o) => ({ id: o.id, order_no: o.order_no })),
          customers: customers.map((c) => ({
            id: c.id,
            email: c.email,
            phone: c.phone,
            linked: c.user_id !== null,
          })),
          authUsers: authUsers.map((u) => ({ id: u.id, email: u.email })),
        },
        null,
        2
      )
    );
    return;
  }

  heading(`Orders to delete (${orders.length})`);
  if (orders.length === 0) console.log("  (none)");
  for (const o of orders) {
    console.log(`  ${o.order_no}  ${o.status.padEnd(9)}  ${o.created_at.slice(0, 10)}`);
  }

  heading(`Customers to delete (${customers.length})`);
  if (customers.length === 0) console.log("  (none)");
  for (const c of customers) {
    const link = c.user_id ? "linked" : "guest ";
    console.log(`  ${link}  ${(c.email ?? "(no email)").padEnd(32)}  ${c.phone}`);
  }

  heading(`Auth users to delete (${authUsers.length})`);
  if (authUsers.length === 0) console.log("  (none)");
  for (const u of authUsers) console.log(`  ${u.email}`);

  heading("Protected (never deleted)");
  for (const a of admins) console.log(`  admin      ${a.email}`);
  for (const e of KEEP_EMAILS) console.log(`  keep-list  ${e}`);
}

/* --------------------------------- delete -------------------------------- */

async function destroy({ customers, orders, authUsers }) {
  // 1. Orders first — order_items and order_status_history cascade from here.
  if (orders.length > 0) {
    const { error } = await supabase
      .from("orders")
      .delete()
      .in("id", orders.map((o) => o.id));
    if (error) throw new Error(`Deleting orders failed: ${error.message}`);
    console.log(`  ✅ deleted ${orders.length} order(s) (+ items & history)`);
  }

  // 2. Customers — safe now that no order references them.
  if (customers.length > 0) {
    const { error } = await supabase
      .from("customers")
      .delete()
      .in("id", customers.map((c) => c.id));
    if (error) throw new Error(`Deleting customers failed: ${error.message}`);
    console.log(`  ✅ deleted ${customers.length} customer(s)`);
  }

  // 3. Auth users — one call each; report per-user failures without aborting
  //    the rest, so a single bad id can't strand the cleanup halfway.
  let deleted = 0;
  const failures = [];
  for (const u of authUsers) {
    const { error } = await supabase.auth.admin.deleteUser(u.id);
    if (error) failures.push(`${u.email}: ${error.message}`);
    else deleted++;
  }
  if (deleted > 0) console.log(`  ✅ deleted ${deleted} auth user(s)`);
  for (const f of failures) console.log(`  ⚠️  ${f}`);
  if (failures.length > 0) {
    throw new Error(`${failures.length} auth user(s) could not be deleted.`);
  }
}

/** Re-run discovery and assert nothing smoke-shaped survived. */
async function verify() {
  const after = await discover();
  const left =
    after.orders.length + after.customers.length + after.authUsers.length;
  if (left === 0) {
    console.log("  ✅ verified — no smoke rows remain");
    return;
  }
  console.log(
    `  ⚠️  ${after.orders.length} order(s), ${after.customers.length} customer(s), ` +
      `${after.authUsers.length} auth user(s) still match. Re-run to clear.`
  );
  process.exitCode = 1;
}

/* ---------------------------------- main ---------------------------------- */

const found = await discover();
report(found);

const total =
  found.orders.length + found.customers.length + found.authUsers.length;

if (AS_JSON) process.exit(0);

if (total === 0) {
  console.log("\nNothing to clean up. ✨\n");
  process.exit(0);
}

if (!CONFIRM) {
  console.log(
    `\nDRY RUN — nothing was deleted. ${total} row(s) matched.\n` +
      `Re-run with --confirm to delete them:\n\n` +
      `  node scripts/cleanup-smoke-data.mjs --confirm\n`
  );
  process.exit(0);
}

heading("Deleting");
await destroy(found);

heading("Verifying");
await verify();

console.log("\nCleanup complete.\n");
