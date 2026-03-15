from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Resume
from schemas import (
    SuggestRequest, SuggestResponse,
    RefineRequest, RefineResponse,
    FinalizeRequest, FinalizeResponse
)
from services.ai_service import generate_suggestions, process_user_edits, full_finalize_pipeline
from config import settings

router = APIRouter(prefix="/api/ai", tags=["ai"])


@router.post("/suggest", response_model=SuggestResponse)
def get_suggestions(data: SuggestRequest, db: Session = Depends(get_db)):
    """Stage 1: Generate AI suggestions using Gemini Flash."""
    resume = db.query(Resume).filter(Resume.id == data.resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    resume_data = {
        "personal_info": resume.personal_info,
        "education": resume.education,
        "experience": resume.experience,
        "skills": resume.skills,
        "projects": resume.projects,
        "extra_info": resume.extra_info,
    }

    suggestions = generate_suggestions(resume_data, data.job_description)

    # Store suggestions on the resume
    resume.ai_suggestions = suggestions
    db.commit()

    return SuggestResponse(
        resume_id=resume.id,
        suggestions=suggestions,
        edit_count=resume.edit_count
    )


@router.post("/refine", response_model=RefineResponse)
def refine_edits(data: RefineRequest, db: Session = Depends(get_db)):
    """Stage 2: Process user edits using Gemini Flash. Max 10 rounds."""
    resume = db.query(Resume).filter(Resume.id == data.resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    if resume.edit_count >= settings.MAX_EDIT_ROUNDS:
        raise HTTPException(
            status_code=400,
            detail=f"Maximum edit rounds ({settings.MAX_EDIT_ROUNDS}) reached. Please finalize your resume."
        )

    resume_data = {
        "personal_info": resume.personal_info,
        "education": resume.education,
        "experience": resume.experience,
        "skills": resume.skills,
        "projects": resume.projects,
        "extra_info": resume.extra_info,
    }

    refined = process_user_edits(resume_data, data.user_edits, data.job_description)

    if "error" not in refined:
        # Update resume with refined content
        if "personal_info" in refined:
            resume.personal_info = refined["personal_info"]
        if "education" in refined:
            resume.education = refined["education"]
        if "experience" in refined:
            resume.experience = refined["experience"]
        if "skills" in refined:
            resume.skills = refined["skills"]
        if "projects" in refined:
            resume.projects = refined["projects"]
        if "extra_info" in refined:
            resume.extra_info = refined["extra_info"]

    resume.edit_count += 1
    resume.ai_suggestions = refined.get("suggestions_for_next_round", {})
    db.commit()

    return RefineResponse(
        resume_id=resume.id,
        refined_content=refined,
        edit_count=resume.edit_count,
        edits_remaining=settings.MAX_EDIT_ROUNDS - resume.edit_count
    )


@router.post("/finalize", response_model=FinalizeResponse)
def finalize_resume(data: FinalizeRequest, db: Session = Depends(get_db)):
    """
    Stage 3+4: Final generation (Claude) + ATS Judge (GPT-4o).
    Requires payment verification.
    """
    resume = db.query(Resume).filter(Resume.id == data.resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Check payment status
    from models import Payment
    payment = db.query(Payment).filter(
        Payment.resume_id == data.resume_id,
        Payment.status == "paid"
    ).first()

    # In test mode, allow bypassing payment for development
    is_test_mode = settings.RAZORPAY_KEY_ID.startswith("rzp_test")

    if not payment and not is_test_mode:
        raise HTTPException(
            status_code=402,
            detail="Payment required before finalization. Please complete ₹50 payment."
        )

    resume_data = {
        "personal_info": resume.personal_info,
        "education": resume.education,
        "experience": resume.experience,
        "skills": resume.skills,
        "projects": resume.projects,
        "extra_info": resume.extra_info,
    }

    # Run full pipeline: Claude → GPT-4o Judge → auto-fix loop
    result = full_finalize_pipeline(resume_data, data.job_description)

    if "error" in result:
        raise HTTPException(status_code=500, detail=f"AI processing error: {result['error']}")

    # Save final content
    resume.final_content = result["final_content"]
    resume.ats_score = result["ats_score"]
    resume.ats_report = result["ats_report"]
    resume.is_finalized = 1
    db.commit()

    return FinalizeResponse(
        resume_id=resume.id,
        final_content=result["final_content"],
        ats_score=result["ats_score"],
        ats_report=result["ats_report"],
        is_ats_approved=result["is_ats_approved"]
    )
