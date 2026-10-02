import logging
from fastapi import FastAPI, BackgroundTasks, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, EmailStr

from app.config import settings
from app.email_service import send_order_status_notification

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")
logger = logging.getLogger("worker")

app = FastAPI(
    title="Sntino Cleaners Worker Service",
    description="Background notifications, templating, and asynchronous processing.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class OrderStatusNotificationRequest(BaseModel):
    order_no: str
    status: str
    customer_name: str
    customer_email: str | None = None
    pickup_date: str | None = None

@app.get("/health")
def health():
    return {"status": "ok", "service": "sntino-worker-py"}

@app.post("/notify/order-status")
def notify_order_status(req: OrderStatusNotificationRequest, background_tasks: BackgroundTasks):
    # Process email notification in background tasks
    background_tasks.add_task(
        send_order_status_notification,
        order_no=req.order_no,
        status=req.status,
        customer_name=req.customer_name,
        customer_email=req.customer_email,
        pickup_date=req.pickup_date,
    )
    return {"status": "enqueued", "order_no": req.order_no}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=settings.port, reload=True)
