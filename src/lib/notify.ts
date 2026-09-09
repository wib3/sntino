import { site } from "./site";
import { env } from "./env";
import { STATUS_LABEL } from "./status";
import type { OrderStatus } from "./types";

/**
 * Notification seam for order status changes.
 *
 * - If RESEND_API_KEY is set, a real email is sent to the customer.
 * - Otherwise we log a clearly-marked stub line so the flow is still
 *   observable during development. See the README to switch it on.
 */

export interface StatusChangePayload {
  orderNo: string;
  status: OrderStatus;
  customerName: string;
  customerEmail: string | null;
  pickupDate?: string | null;
}

/**
 * Escapes text for safe interpolation into the HTML email body.
 *
 * `customerName` (and the order number) originate from user input, so
 * interpolating them raw would let a customer named e.g.
 * `<img src=x onerror=…>` inject markup into every notification we send about
 * their order.
 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Absolute URL to the customer's account dashboard. */
function accountUrl(): string {
  return `${env.siteUrl}/account`;
}

function subjectFor(p: StatusChangePayload): string {
  return `${site.name} — order ${p.orderNo} is now ${STATUS_LABEL[p.status].toLowerCase()}`;
}

function bodyFor(p: StatusChangePayload): { text: string; html: string } {
  const url = accountUrl();

  const text = [
    `Hi ${p.customerName},`,
    ``,
    `Your order ${p.orderNo} is now: ${STATUS_LABEL[p.status]}.`,
    p.pickupDate ? `Pickup was scheduled for ${p.pickupDate}.` : "",
    ``,
    `Sign in to your account to follow this order:`,
    url,
    ``,
    `— ${site.name}, ${site.contact.phone}`,
  ]
    .filter(Boolean)
    .join("\n");

  // Every interpolated value below is escaped — see escapeHtml.
  const name = escapeHtml(p.customerName);
  const orderNo = escapeHtml(p.orderNo);
  const statusLabel = escapeHtml(STATUS_LABEL[p.status]);
  const href = escapeHtml(url);

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;color:#0f172a">
      <h2 style="color:#1d4ed8;margin-bottom:4px">${escapeHtml(site.name)}</h2>
      <p>Hi ${name},</p>
      <p>Your order <strong>${orderNo}</strong> is now:
        <strong style="color:#1d4ed8">${statusLabel}</strong>.</p>
      <p>Sign in to your account to follow this order on our
        <a href="${href}">order page</a>.</p>
      <p style="color:#64748b;font-size:13px;border-top:1px solid #e2e8f0;padding-top:12px">
        ${escapeHtml(site.name)} · ${escapeHtml(site.contact.phone)}<br/>${escapeHtml(site.contact.address)}, ${escapeHtml(site.contact.city)}
      </p>
    </div>`;

  return { text, html };
}

export async function notifyStatusChange(p: StatusChangePayload): Promise<void> {
  const { text, html } = bodyFor(p);
  const subject = subjectFor(p);

  if (env.resendApiKey && p.customerEmail) {
    try {
      const { Resend } = await import("resend");
      const resend = new Resend(env.resendApiKey);
      const { error } = await resend.emails.send({
        from: env.notificationsFrom,
        to: p.customerEmail,
        subject,
        text,
        html,
      });
      if (error) {
        console.error("[notification] Resend error:", error);
      } else {
        console.log(`[notification] emailed ${p.customerEmail}: ${subject}`);
      }
    } catch (err) {
      console.error("[notification] failed to send:", err);
    }
    return;
  }

  if (env.resendApiKey && !p.customerEmail) {
    console.log(
      `[notification] no email on file for order ${p.orderNo} — skipping send.`
    );
    return;
  }

  console.log(
    `[notification stub] order ${p.orderNo} → ${p.status} (customer: ${p.customerName}, email: ${p.customerEmail ?? "none"}). ` +
      `Set RESEND_API_KEY in .env.local to send real email.`
  );
}
