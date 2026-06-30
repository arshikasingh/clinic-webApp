"""Twilio SMS + WhatsApp reminder helpers.

Reads credentials from env. If unconfigured, send_* return a structured
{ok: False, reason: 'not_configured'} so the API can surface a friendly hint.
"""
import os
from typing import Literal

from twilio.rest import Client


def _client():
    sid = os.environ.get("TWILIO_ACCOUNT_SID")
    tok = os.environ.get("TWILIO_AUTH_TOKEN")
    if not sid or not tok:
        return None
    return Client(sid, tok)


def is_configured(channel: Literal["sms", "whatsapp"]) -> bool:
    sid = os.environ.get("TWILIO_ACCOUNT_SID")
    tok = os.environ.get("TWILIO_AUTH_TOKEN")
    if not sid or not tok:
        return False
    if channel == "sms":
        return bool(os.environ.get("TWILIO_FROM_NUMBER"))
    return bool(os.environ.get("TWILIO_WHATSAPP_FROM"))


def send_message(to: str, body: str, channel: Literal["sms", "whatsapp"]):
    client = _client()
    if not client or not is_configured(channel):
        return {"ok": False, "reason": "not_configured",
                "hint": "Add TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, "
                        "TWILIO_FROM_NUMBER (sms) / TWILIO_WHATSAPP_FROM (whatsapp) "
                        "to /app/backend/.env"}
    try:
        if channel == "whatsapp":
            from_ = os.environ["TWILIO_WHATSAPP_FROM"]
            if not from_.startswith("whatsapp:"):
                from_ = f"whatsapp:{from_}"
            to_ = to if to.startswith("whatsapp:") else f"whatsapp:{to}"
        else:
            from_ = os.environ["TWILIO_FROM_NUMBER"]
            to_ = to
        msg = client.messages.create(body=body, from_=from_, to=to_)
        return {"ok": True, "sid": msg.sid, "status": msg.status}
    except Exception as e:
        return {"ok": False, "reason": "send_failed", "error": str(e)}
