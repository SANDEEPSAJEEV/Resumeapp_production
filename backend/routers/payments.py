from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Payment, Resume
from schemas import PaymentCreateRequest, PaymentCreateResponse, PaymentVerifyRequest, PaymentVerifyResponse
from services.payment_service import create_order, verify_payment_signature
from config import settings
import uuid

router = APIRouter(prefix="/api/payments", tags=["payments"])


@router.post("/create-order", response_model=PaymentCreateResponse)
def create_payment_order(data: PaymentCreateRequest, db: Session = Depends(get_db)):
    """Create a Razorpay order for ₹50."""
    resume = db.query(Resume).filter(Resume.id == data.resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Check if already paid
    existing = db.query(Payment).filter(
        Payment.resume_id == data.resume_id,
        Payment.status == "paid"
    ).first()
    if existing:
        raise HTTPException(status_code=400, detail="Resume already paid for")

    try:
        order = create_order()
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment gateway error: {str(e)}")

    # Save payment record
    payment = Payment(
        id=str(uuid.uuid4()),
        user_id=data.user_id,
        resume_id=data.resume_id,
        razorpay_order_id=order["id"],
        amount=settings.PAYMENT_AMOUNT,
        currency=settings.PAYMENT_CURRENCY,
        status="created"
    )
    db.add(payment)
    db.commit()

    return PaymentCreateResponse(
        order_id=order["id"],
        amount=settings.PAYMENT_AMOUNT,
        currency=settings.PAYMENT_CURRENCY,
        razorpay_key_id=settings.RAZORPAY_KEY_ID
    )


@router.post("/verify", response_model=PaymentVerifyResponse)
def verify_payment(data: PaymentVerifyRequest, db: Session = Depends(get_db)):
    """Verify payment after Razorpay callback."""
    payment = db.query(Payment).filter(
        Payment.razorpay_order_id == data.razorpay_order_id
    ).first()

    if not payment:
        raise HTTPException(status_code=404, detail="Payment order not found")

    # Verify signature
    is_valid = verify_payment_signature(
        data.razorpay_order_id,
        data.razorpay_payment_id,
        data.razorpay_signature
    )

    if is_valid:
        payment.razorpay_payment_id = data.razorpay_payment_id
        payment.razorpay_signature = data.razorpay_signature
        payment.status = "paid"
        db.commit()
        return PaymentVerifyResponse(status="success", message="Payment verified successfully")
    else:
        payment.status = "failed"
        db.commit()
        raise HTTPException(status_code=400, detail="Payment verification failed")


@router.get("/status/{order_id}")
def payment_status(order_id: str, db: Session = Depends(get_db)):
    """Check payment status."""
    payment = db.query(Payment).filter(
        Payment.razorpay_order_id == order_id
    ).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return {"status": payment.status, "order_id": order_id}
