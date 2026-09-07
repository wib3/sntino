#!/usr/bin/env node
/**
 * Create the first (or an additional) admin account.
 *
 *   npm run create-admin -- "staff@example.com" "a-strong-password"
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY from the
 * environment or from .env.local (Node doesn't load that file by itself).
 *
 * This creates the Supabase Auth user (email confirmed) and adds them to the
 * `admins` table so they can use the /admin dashboard. Run it from the repo
 * root after your Supabase keys are in .env.local.
 */
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

function loadDotEnv(path) {
  try {
    const text = readFileSync(path, "utf8");
    const out = {};
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eq = trimmed.indexOf("=");
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      const value = trimmed.slice(eq + 1).trim();
      if (key) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

const email = process.argv[2];
const password = process.argv[3];

if (!email || !password) {
  console.error("Usage: npm run create-admin -- <email> <password>");
  process.exit(1);
}
if (password.length < 8) {
  console.error("Password must be at least 8 characters.");
  process.exit(1);
}

const fileEnv = loadDotEnv(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || fileEnv.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || fileEnv.SUPABASE_SERVICE_ROLE_KEY;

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

let userId = null;

const { data: created, error } = await supabase.auth.admin.createUser({
  email,
  password,
  email_confirm: true,
});
if (!error) {
  userId = created?.user?.id ?? null;
} else if (error.status === 409 || /already registered/i.test(error.message)) {
  // Auth user exists — look it up so we can still promote them.
  const { data: listed } = await supabase.auth.admin.listUsers({ perPage: 1000 });
  const existing = (listed?.users ?? []).find(
    (u) => u.email?.toLowerCase() === email.toLowerCase()
  );
  userId = existing?.id ?? null;
  if (!userId) {
    console.error("Could not find the existing auth user to promote.");
    process.exit(1);
  }
  console.log(`Auth user ${email} already exists — promoting to admin.`);
} else {
  console.error("Could not create the auth user:", error.message);
  process.exit(1);
}

const { error: insertError } = await supabase
  .from("admins")
  .upsert({ user_id: userId, email: email.toLowerCase() }, { onConflict: "user_id" });
if (insertError) {
  console.error("Could not add admin row:", insertError.message);
  process.exit(1);
}

console.log(`\nDone! ${email} is now an admin.`);
console.log("Sign in at http://localhost:3000/admin/login (or your deployed site).\n");
