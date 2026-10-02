import logging
from app.config import settings
from app.templates import render_order_status_email

logger = logging.getLogger("worker.email")

def send_order_status_notification(order_no: str, status: str, customer_name: str, customer_email: str | None, pickup_date: str | None = None) -> dict:
    subject, text_body, html_body = render_order_status_email(
        order_no=order_no,
        status=status,
        customer_name=customer_name,
        pickup_date=pickup_date,
        site_url=settings.site_url,
    )

    if not customer_email:
        logger.info(f"[notification stub] Order {order_no} status changed to {status}. No email address on file.")
        return {"status": "skipped", "reason": "no_email"}

    if settings.resend_api_key:
        try:
            import resend
            resend.api_key = settings.resend_api_key
            params = {
                "from": settings.notifications_from,
                "to": [customer_email],
                "subject": subject,
                "text": text_body,
                "html": html_body,
            }
            response = resend.Emails.send(params)
            logger.info(f"[notification] Emailed {customer_email} for order {order_no}: {subject} (id: {response.get('id')})")
            return {"status": "sent", "resend_id": response.get("id")}
        except Exception as e:
            logger.error(f"[notification] Error sending email via Resend: {e}")
            return {"status": "error", "error": str(e)}

    # Stub mode
    logger.info(
        f"[notification stub] Order {order_no} status changed to {status}. "
        f"Recipient: {customer_email}. Subject: '{subject}'"
    )
    return {"status": "stub_logged", "order_no": order_no, "recipient": customer_email}
