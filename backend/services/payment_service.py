"""Payment service — Razorpay integration."""
import razorpay
import hmac
import hashlib
from config import settings


def create_razorpay_client():
    return razorpay.Client(auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET))


def create_order(amount: int = None, currency: str = None) -> dict:
    """Create a Razorpay order for ₹50."""
    client = create_razorpay_client()
    order_data = {
        "amount": amount or settings.PAYMENT_AMOUNT,
        "currency": currency or settings.PAYMENT_CURRENCY,
        "payment_capture": 1  # auto-capture
    }
    order = client.order.create(data=order_data)
    return order


def verify_payment_signature(order_id: str, payment_id: str, signature: str) -> bool:
    """Verify Razorpay payment signature."""
    try:
        message = f"{order_id}|{payment_id}"
        generated_signature = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode(),
            message.encode(),
            hashlib.sha256
        ).hexdigest()
        return hmac.compare_digest(generated_signature, signature)
    except Exception:
        return False
