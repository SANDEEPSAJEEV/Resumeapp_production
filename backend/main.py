from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db
from routers import resumes, ai, payments, upload, export

app = FastAPI(
    title="AI ATS Resume Builder",
    description="AI-powered resume builder with ATS optimization, scoring, and multi-format export.",
    version="1.0.0"
)

# CORS — allow Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount routers
app.include_router(resumes.router)
app.include_router(ai.router)
app.include_router(payments.router)
app.include_router(upload.router)
app.include_router(export.router)


@app.on_event("startup")
def startup():
    init_db()


@app.get("/")
def root():
    return {
        "name": "AI ATS Resume Builder API",
        "version": "1.0.0",
        "endpoints": {
            "resumes": "/api/resumes",
            "ai": "/api/ai",
            "payments": "/api/payments",
            "upload": "/api/upload",
            "export": "/api/export",
            "docs": "/docs"
        }
    }
