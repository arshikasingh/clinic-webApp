"""Razorpay payment helpers. Returns structured errors when keys missing."""
import os
import razorpay


def is_configured() -> bool:
    return bool(os.environ.get("RAZORPAY_KEY_ID") and os.environ.get("RAZORPAY_KEY_SECRET"))


def _client():
    return razorpay.Client(
        auth=(os.environ["RAZORPAY_KEY_ID"], os.environ["RAZORPAY_KEY_SECRET"])
    )


def key_id() -> str | None:
    return os.environ.get("RAZORPAY_KEY_ID") or None


def create_order(amount_rupees: float, receipt: str, notes: dict | None = None):
    if not is_configured():
        return {"ok": False, "reason": "not_configured",
                "hint": "Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to /app/backend/.env"}
    try:
        amt_paise = int(round(amount_rupees * 100))
        order = _client().order.create({
            "amount": amt_paise,
            "currency": "INR",
            "receipt": receipt[:40],
            "notes": notes or {},
            "payment_capture": 1,
        })
        return {"ok": True, "order": order, "key_id": key_id()}
    except Exception as e:
        return {"ok": False, "reason": "create_failed", "error": str(e)}


def verify_signature(order_id: str, payment_id: str, signature: str) -> bool:
    if not is_configured():
        return False
    try:
        _client().utility.verify_payment_signature({
            "razorpay_order_id": order_id,
            "razorpay_payment_id": payment_id,
            "razorpay_signature": signature,
        })
        return True
    except Exception:
        return False
