import os
from dotenv import load_dotenv

load_dotenv()


class Settings:
    # AI Model Keys
    GOOGLE_API_KEY: str = os.getenv("GOOGLE_API_KEY", "")
    ANTHROPIC_API_KEY: str = os.getenv("ANTHROPIC_API_KEY", "")
    OPENAI_API_KEY: str = os.getenv("OPENAI_API_KEY", "")

    # Razorpay
    RAZORPAY_KEY_ID: str = os.getenv("RAZORPAY_KEY_ID", "")
    RAZORPAY_KEY_SECRET: str = os.getenv("RAZORPAY_KEY_SECRET", "")

    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./resume_builder.db")

    # App settings
    MAX_EDIT_ROUNDS: int = 10
    PAYMENT_AMOUNT: int = 5000  # ₹50 in paise
    PAYMENT_CURRENCY: str = "INR"

    # AI Models
    SUGGESTION_MODEL: str = "gpt-4o-mini"
    FINAL_MODEL: str = "gpt-4o"
    JUDGE_MODEL: str = "gpt-4o"
    ATS_PASS_THRESHOLD: int = 95  # Minimum ATS score to pass


settings = Settings()
