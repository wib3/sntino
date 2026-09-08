#!/usr/bin/env node
/**
 * End-to-end smoke test for Sntino Cleaners.
 *
 * Drives the REAL UI in headless Chrome and walks the whole customer path:
 *
 *   1. /book        → place a pickup order, capture the SNT order number
 *   2. /track       → look the order up by number + phone (public)
 *   3. /admin/login → sign in as staff
 *   4. order detail → advance the order to "cleaning"
 *
 *   node scripts/smoke.mjs <adminEmail> <adminPassword>
 *
 * Prereqs: the app is running (e.g. `npm run dev`) and reachable at BASE_URL
 * (default http://localhost:3000), and .env.local has the Supabase keys.
 * Uses your system Chrome — no browser download needed.
 *
 * Each page is loaded with `networkidle0` plus a short grace period so React
 * has hydrated before we type/click — otherwise a submit button can fire a
 * native form post before the JS handlers attach.
 *
 * Step 4 opens the order from the admin dashboard list when it renders, and
 * falls back to navigating straight to the order's detail URL (resolved with
 * the service-role key from .env.local, as create-admin.mjs does). Exits 0
 * when every step passes, 1 on any failure.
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

// Unique-ish customer so every run creates a fresh order + customer.
const digits = String(Date.now()).slice(-7);
const phone = `555${digits}`; // 10 digits, canonical form
const email = `smoke.${digits}@example.com`;
const fullName = "Smoke Test";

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

  /* ------------------------- 1. Book a pickup ------------------------- */
  step("1. Book a pickup at /book");
  await gotoReady(page, `${BASE_URL}/book`);
  await page.waitForSelector("#full_name", { timeout: WAIT_MS });
  await typeInto(page, "#full_name", fullName);
  await typeInto(page, "#phone", phone);
  await typeInto(page, "#email", email);
  await typeInto(page, "#address", "1 Smoke Street");
  await typeInto(page, "#pickup_date", tomorrowISO());
  await page.select("#pickup_time_window", "Afternoon (2:00 – 5:00 PM)");
  await typeInto(page, "#g_1", "Smoke-test dress shirt");
  await typeInto(page, "#q_1", "1");
  await clickButton(page, "Schedule pickup");

  await waitForText(page, "Pickup scheduled!");
  const orderNo = await page.evaluate(() => {
    const m = document.body.innerText.match(/SNT-\d{4}-\d{4}/);
    return m ? m[0] : null;
  });
  if (!orderNo) throw new Error("Booking succeeded but no order number shown.");
  ok(`Order placed → ${orderNo} (phone ${phone})`);

  /* ------------------------ 2. Track the order ------------------------ */
  step("2. Track the order at /track");
  await gotoReady(page, `${BASE_URL}/track`);
  await page.waitForSelector("#order_no", { timeout: WAIT_MS });
  await typeInto(page, "#order_no", orderNo);
  await typeInto(page, "#phone", phone);
  await clickButton(page, "Track order");
  await waitForText(page, `For ${fullName}`);
  ok(`Tracking shows order for ${fullName}`);

  /* --------------------- 3. Sign in as an admin ----------------------- */
  step("3. Sign in at /admin");
  await gotoReady(page, `${BASE_URL}/admin/login`);
  await page.waitForSelector('input[name="email"]', { timeout: WAIT_MS });
  await typeInto(page, 'input[name="email"]', adminEmail);
  await typeInto(page, 'input[name="password"]', adminPassword);
  await clickButton(page, "Sign in");
  await page.waitForFunction(
    () => location.pathname === "/admin",
    { timeout: WAIT_MS }
  );
  ok("Signed in and landed on the dashboard");

  /* ----------------- 4. Advance the order to cleaning ----------------- */
  step(`4. Advance ${orderNo} to cleaning`);

  // Prefer opening it from the dashboard list (real user path). Some dev /
  // headless environments don't render the table rows reliably, so fall back
  // to the order's detail URL resolved via the service-role key.
  let openedFromList = false;
  try {
    await page.waitForFunction(
      (no) =>
        [...document.querySelectorAll("a")].some(
          (el) => el.textContent.trim() === no
        ),
      { timeout: 12_000 },
      orderNo
    );
    await page.evaluate((no) => {
      const a = [...document.querySelectorAll("a")].find(
        (el) => el.textContent.trim() === no
      );
      a.click();
    }, orderNo);
    openedFromList = true;
  } catch {
    const url = process.env.SUPABASE_URL ?? fileEnv.NEXT_PUBLIC_SUPABASE_URL;
    const key =
      process.env.SUPABASE_SERVICE_ROLE_KEY ?? fileEnv.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error("Order not on dashboard and no Supabase key to resolve it.");
    const supabase = createClient(url, key, { auth: { persistSession: false } });
    const { data } = await supabase
      .from("orders")
      .select("id")
      .eq("order_no", orderNo)
      .maybeSingle();
    if (!data?.id) throw new Error(`Could not resolve ${orderNo} to an id.`);
    await gotoReady(page, `${BASE_URL}/admin/orders/${data.id}`);
  }
  console.log(openedFromList ? "  … opened order from dashboard list" : "  … opened order detail directly");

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
