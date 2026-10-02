import os
from pydantic import BaseModel

class Settings(BaseModel):
    port: int = int(os.getenv("PORT", "8000"))
    resend_api_key: str = os.getenv("RESEND_API_KEY", "")
    notifications_from: str = os.getenv("NOTIFICATIONS_FROM", "Sntino Cleaners <onboarding@resend.dev>")
    site_url: str = os.getenv("SITE_URL", "http://localhost:3000").rstrip("/")

settings = Settings()
