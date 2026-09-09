import { describe, it, expect } from "vitest";
import { escapeHtml } from "@/lib/notify";

/**
 * Regression tests for the HTML-injection fix in src/lib/notify.ts.
 *
 * `customerName` is user-supplied (it comes straight off the sign-up and
 * booking forms) and is interpolated into the HTML email body, so it must be
 * escaped before it reaches a recipient's inbox.
 */
describe("escapeHtml", () => {
  it("neutralises a script tag", () => {
    expect(escapeHtml("<script>alert(1)</script>")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;"
    );
  });

  it("neutralises an onerror image payload", () => {
    const out = escapeHtml('<img src=x onerror="alert(1)">');
    expect(out).not.toContain("<img");
    expect(out).not.toContain('"');
  });

  it("escapes each dangerous character", () => {
    expect(escapeHtml("&")).toBe("&amp;");
    expect(escapeHtml("<")).toBe("&lt;");
    expect(escapeHtml(">")).toBe("&gt;");
    expect(escapeHtml('"')).toBe("&quot;");
    expect(escapeHtml("'")).toBe("&#39;");
  });

  it("escapes ampersands first so entities aren't double-broken", () => {
    // A naive order would turn "<" into "&lt;" and then re-escape the "&",
    // producing "&amp;lt;" — which renders as literal "&lt;" to the reader.
    expect(escapeHtml("<")).toBe("&lt;");
    expect(escapeHtml("&lt;")).toBe("&amp;lt;");
  });

  it("leaves ordinary names untouched", () => {
    expect(escapeHtml("Ada Lovelace")).toBe("Ada Lovelace");
    expect(escapeHtml("Jean-Luc O Brien")).toBe("Jean-Luc O Brien");
  });

  it("escapes an apostrophe in a real-world name", () => {
    // Correct behaviour, though it renders fine either way in an HTML body.
    expect(escapeHtml("O'Brien")).toBe("O&#39;Brien");
  });

  it("handles an empty string", () => {
    expect(escapeHtml("")).toBe("");
  });
});
