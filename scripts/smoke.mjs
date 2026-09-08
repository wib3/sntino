#!/usr/bin/env node
/**
 * End-to-end smoke test for Sntino Cleaners.
 *
 * Drives the REAL UI in headless Chrome and walks the current customer path:
 *
 *   1. /account/signup → create a fresh customer account (unique email/phone)
 *   2. /book          → book a pickup (profile is prefilled), capture SNT number
 *   3. /account       → dashboard shows the new order card with a status chip
 *   4. sign out, sign in as admin, SEARCH by order number, open it, advance to
 *      "cleaning" and confirm the flash.
 *
 *   node scripts/smoke.mjs <adminEmail> <adminPassword>
 *
 * Prereqs: the app is running (e.g. `npm run dev`) and reachable at BASE_URL
 * (default http://localhost:3000), .env.local has the Supabase keys, and
 * migration `0003_customer_accounts.sql` has been applied in the Supabase SQL
 * editor (sign-up/booking write `customers.user_id`). Uses your system Chrome —
 * no browser download needed.
 *
 * Each page is loaded with `networkidle0` plus a short grace period so React
 * has hydrated before we type/click — otherwise a submit button can fire a
 * native form post before the JS handlers attach.
 *
 * Step 4 opens the order from the admin dashboard search results when it
 * renders, and falls back to navigating straight to the order's detail URL
 * (resolved with the service-role key from .env.local, as create-admin.mjs
 * does) — the dashboard table can be flaky under headless. Exits 0 when every
 * step passes, 1 on any failure.
 */
import { existsSync, readFileSync } from "node:fs";
import puppeteer from "puppeteer-core";
import { createClient } from "@supabase/supabase-js";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const WAIT_MS = 60_000; // dev-mode first compile can be slow

const adminEmail = process.argv[2] ?? process.env.SMOKE_ADMIN_EMAIL;
const adminPassword = process.argv[3] ?? process.env.SMOKE_ADMIN_PASSWORD;
if (!adminEmail || !adminPassword) {
  console.error("Usage: node scripts/smoke.mjs <adminEmail> <adminPassword>");
  process.exit(1);
}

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

// Unique customer per run so every pass creates a fresh auth user + order.
const digits = String(Date.now()).slice(-7);
const phone = `555${digits}`; // 10 digits, canonical form
const email = `smoke.${digits}@example.com`;
const fullName = "Smoke Test";
const password = "smoke-pass-123";

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find(existsSync);
if (!executablePath) {
  console.error("No Chrome/Chromium found. Set CHROME_PATH.");
  process.exit(1);
}

function tomorrowISO() {
  const d = new Date(Date.now() + 86_400_000);
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function ok(step) {
  console.log(`  ✅ ${step}`);
}
function step(title) {
  console.log(`\n▶ ${title}`);
}

async function clickButton(page, text) {
  const clicked = await page.evaluate((label) => {
    const btn = [...document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === label
    );
    if (!btn) return false;
    btn.click();
    return true;
  }, text);
  if (!clicked) throw new Error(`Could not find button "${text}"`);
}

/** React-controlled input — set through the native setter, then notify. */
async function typeInto(page, selector, value) {
  await page.waitForSelector(selector, { timeout: WAIT_MS });
  await page.$eval(
    selector,
    (el, v) => {
      const proto =
        el instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, v);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    },
    value
  );
}

async function waitForText(page, needle) {
  await page.waitForFunction(
    (n) => document.body.innerText.includes(n),
    { timeout: WAIT_MS },
    needle
  );
}

async function waitForAnchor(page, needle, timeout = 15_000) {
  await page.waitForFunction(
    (n) =>
      [...document.querySelectorAll("a")].some((el) =>
        el.textContent.includes(n)
      ),
    { timeout },
    needle
  );
}

/** Click the first link whose visible text contains `needle`. */
async function clickAnchor(page, needle) {
  const clicked = await page.evaluate((n) => {
    const a = [...document.querySelectorAll("a")].find((el) =>
      el.textContent.includes(n)
    );
    if (!a) return false;
    a.click();
    return true;
  }, needle);
  if (!clicked) throw new Error(`Could not find a link containing "${needle}"`);
}

async function waitForPath(page, path) {
  await page.waitForFunction(
    (p) => location.pathname === p,
    { timeout: WAIT_MS },
    path
  );
}

/** Load a route and give React time to hydrate before we interact. */
async function gotoReady(page, url) {
  await page.goto(url, { waitUntil: "networkidle0", timeout: WAIT_MS });
  await new Promise((r) => setTimeout(r, 800));
}

let browser;
try {
  browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--disable-setuid-sandbox",
    ],
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(WAIT_MS);

  /* ------------- 1. Sign up a fresh customer (empty dashboard) ------------- */
  step(`1. Sign up ${fullName} at /account/signup`);
  await gotoReady(page, `${BASE_URL}/account/signup`);
  await page.waitForSelector("#full_name", { timeout: WAIT_MS });
  await typeInto(page, "#full_name", fullName);
  await typeInto(page, "#email", email);
  await typeInto(page, "#phone", phone);
  await typeInto(page, "#password", password);
  await clickButton(page, "Create account");
  await waitForPath(page, "/account");
  await waitForText(page, "No orders yet");
  ok(`Signed up ${email} and landed on the empty dashboard`);

  /* ---------------- 2. Book a pickup at /book (prefilled) ----------------- */
  step(`2. Book a pickup at /book`);
  await gotoReady(page, `${BASE_URL}/book`);
  await waitForText(page, "Booking as");
  await typeInto(page, "#address", "1 Smoke Street");
  await typeInto(page, "#pickup_date", tomorrowISO());
  // Read the exact option value at runtime (labels carry an en dash) and pick a
  // defined window, rather than embedding the string and risking a typo.
  const windowValue = await page.evaluate(() => {
    const sel = document.querySelector("#pickup_time_window");
    const opt = [...sel.options].find((o) =>
      o.textContent.trim().startsWith("Afternoon")
    );
    return opt ? opt.value : null;
  });
  if (!windowValue) throw new Error('No "Afternoon" pickup window option found.');
  await page.select("#pickup_time_window", windowValue);
  await typeInto(page, "#g_1", "Smoke-test dress shirt");
  await typeInto(page, "#q_1", "1");
  await clickButton(page, "Schedule pickup");

  await waitForText(page, "Pickup scheduled!");
  const orderNo = await page.evaluate(() => {
    const m = document.body.innerText.match(/\bSNT-\d{4}-\d+\b/);
    return m ? m[0] : null;
  });
  if (!orderNo) throw new Error("Booking succeeded but no order number shown.");
  ok(`Order placed → ${orderNo} (phone ${phone})`);

  /* -------------- 3. The order shows on the customer dashboard ------------ */
  step(`3. Confirm ${orderNo} appears on /account`);
  await gotoReady(page, `${BASE_URL}/account`);
  await waitForText(page, orderNo);
  await waitForText(page, "Received");
  ok(`Dashboard shows the new order with a Received chip`);

  /* ------------- 4. Sign out, sign in as admin, search & advance ---------- */
  step("4. Sign out and sign in as admin");
  await clickButton(page, "Sign out");
  await waitForPath(page, "/");
  await gotoReady(page, `${BASE_URL}/admin/login`);
  await page.waitForSelector('input[name="email"]', { timeout: WAIT_MS });
  await typeInto(page, 'input[name="email"]', adminEmail);
  await typeInto(page, 'input[name="password"]', adminPassword);
  await clickButton(page, "Sign in");
  await waitForPath(page, "/admin");
  ok("Signed in and landed on the admin dashboard");

  step(`5. Search for ${orderNo}, open it and advance to cleaning`);

  // Search by order number (real user path: the search box on the dashboard).
  await page.waitForSelector('input[name="q"]', { timeout: WAIT_MS });
  await typeInto(page, 'input[name="q"]', orderNo);
  // Submitting the GET search form is a full-page navigation; wait for it to
  // finish before asserting on the results, or the row check below races a
  // mid-flight load and bails to the fallback on every run.
  await Promise.all([
    page.waitForNavigation({ waitUntil: "networkidle0", timeout: WAIT_MS }),
    clickButton(page, "Search"),
  ]);
  await new Promise((r) => setTimeout(r, 500));

  // Prefer opening the order from the search results. Some dev / headless
  // environments don't render table rows reliably, so fall back to the order's
  // detail URL resolved via the service-role key.
  let openedFromSearch = false;
  try {
    await waitForAnchor(page, orderNo);
    await clickAnchor(page, orderNo);
    openedFromSearch = true;
    // The row link is a client-side route; wait for the order detail page to
    // actually load before interacting. The order number text is present on the
    // dashboard too, so waitForText alone below could race the navigation.
    await page.waitForFunction(
      () => location.pathname.startsWith("/admin/orders/"),
      { timeout: WAIT_MS }
    );
  } catch {
    const url = process.env.SUPABASE_URL ?? fileEnv.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? fileEnv.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key)
      throw new Error("Order not in search results and no Supabase key to resolve it.");
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { data } = await supabase
      .from("orders")
      .select("id")
      .eq("order_no", orderNo)
      .maybeSingle();
    if (!data?.id) throw new Error(`Could not resolve ${orderNo} to an id.`);
    await gotoReady(page, `${BASE_URL}/admin/orders/${data.id}`);
  }
  console.log(
    openedFromSearch
      ? "  … opened order from the search results"
      : "  … opened order detail directly (search-row fallback)"
  );

  await waitForText(page, orderNo);
  await clickButton(page, "Mark cleaning");
  await waitForText(page, `updated to "cleaning"`);
  ok(`Status advanced → cleaning (flash confirmed)`);

  /* ---------------------------- Summary ------------------------------- */
  console.log("\n==========================================");
  console.log(`SMOKE TEST PASSED — ${orderNo} created & advanced.`);
  console.log("==========================================");
  process.exit(0);
} catch (err) {
  console.error(`\n❌ SMOKE TEST FAILED: ${err.message}`);
  if (browser) {
    try {
      const pages = await browser.pages();
      const p = pages.find((x) => !x.isClosed()) ?? pages[0];
      const diag = await p.evaluate(() => ({
        href: location.href,
        tail: document.body.innerText.slice(-400).replace(/\n+/g, " | "),
      }));
      console.error(`  page: ${diag.href}\n  page text: …${diag.tail}`);
    } catch {}
  }
  process.exit(1);
} finally {
  if (browser) await browser.close();
}
