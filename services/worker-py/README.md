# Sntino Cleaners — Python Notification Worker Service

The specialized worker microservice for Sntino Cleaners, built with **Python 3.12** and **FastAPI**.

---

## 1. Responsibilities

- **Asynchronous Communications:** Handles background dispatch of customer emails when order statuses change (Received, Cleaning, Ready, Delivered, Cancelled).
- **Email Templating:** Prepares both responsive HTML email bodies (with automatic sanitization and CSS styling) and clean plain-text alternatives.
- **Provider Flexibility:** Integrates with the **Resend API** when `RESEND_API_KEY` is supplied, and automatically operates in **Stub Mode** (structured console logging) during local development when keys are not configured.

---

## 2. Directory Structure

```
services/worker-py/
├── app/
│   ├── config.py          # Environment settings loader
│   ├── email_service.py   # Resend client & stub logger
│   ├── main.py            # FastAPI entry point & routes
│   └── templates.py       # HTML & text email template renderers
├── Dockerfile             # Container definition
├── README.md              # Documentation
└── requirements.txt       # Dependencies
```

---

## 3. Endpoints

- `GET /health` — Health check
- `POST /notify/order-status` — Enqueues and sends an order status notification email:
  ```json
  {
    "order_no": "SNT-2026-0001",
    "status": "cleaning",
    "customer_name": "Jane Doe",
    "customer_email": "jane@example.com",
    "pickup_date": "2026-10-05"
  }
  ```

---

## 4. Running Locally

### Virtual Environment Setup
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

### Running the Worker
```bash
uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```
