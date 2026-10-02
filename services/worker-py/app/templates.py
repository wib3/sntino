import html

STATUS_LABELS = {
    "received": "Received",
    "cleaning": "In Cleaning",
    "ready": "Ready for Pickup",
    "delivered": "Delivered",
    "cancelled": "Cancelled",
}

def render_order_status_email(order_no: str, status: str, customer_name: str, pickup_date: str | None, site_url: str) -> tuple[str, str, str]:
    status_label = STATUS_LABELS.get(status.lower(), status.capitalize())
    subject = f"Sntino Cleaners — Order {order_no} is now {status_label.lower()}"

    account_url = f"{site_url}/account.html"

    # Plain text version
    text_lines = [
        f"Hi {customer_name},",
        "",
        f"Your order {order_no} is now: {status_label}.",
    ]
    if pickup_date:
        text_lines.append(f"Pickup was scheduled for: {pickup_date}.")
    text_lines.extend([
        "",
        "Sign in to your account to view your order status:",
        account_url,
        "",
        "— Sntino Cleaners",
    ])
    text_body = "\n".join(text_lines)

    # HTML version (sanitized)
    safe_name = html.escape(customer_name)
    safe_order_no = html.escape(order_no)
    safe_status = html.escape(status_label)
    safe_url = html.escape(account_url)

    html_body = f"""
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 540px; margin: 0 auto; padding: 24px; color: #1e293b; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px;">
      <h2 style="color: #1d4ed8; margin-top: 0; margin-bottom: 8px;">Sntino Cleaners</h2>
      <p style="font-size: 16px; line-height: 1.5;">Hi {safe_name},</p>
      <p style="font-size: 16px; line-height: 1.5;">
        Your order <strong>{safe_order_no}</strong> is now:
        <span style="display: inline-block; padding: 4px 10px; font-weight: 600; color: #1d4ed8; background-color: #eff6ff; border-radius: 6px;">
          {safe_status}
        </span>
      </p>
      {"<p style='color: #64748b; font-size: 14px;'>Pickup date: " + html.escape(pickup_date) + "</p>" if pickup_date else ""}
      <div style="margin: 24px 0;">
        <a href="{safe_url}" style="background-color: #1d4ed8; color: #ffffff; padding: 10px 20px; text-decoration: none; border-radius: 8px; font-weight: 500; font-size: 15px; display: inline-block;">
          View Order Status
        </a>
      </div>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin-top: 28px; margin-bottom: 16px;" />
      <p style="font-size: 13px; color: #64748b; margin: 0;">
        Sntino Cleaners · 555-0199 · info@sntinocleaners.com
      </p>
    </div>
    """

    return subject, text_body, html_body
