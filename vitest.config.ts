import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Unit tests cover the pure, server-independent logic in src/lib — validation,
 * status transitions, formatting and email escaping. Anything that needs
 * Supabase or a browser is covered by scripts/smoke.mjs instead.
 */
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});
