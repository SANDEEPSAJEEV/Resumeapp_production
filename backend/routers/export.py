from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from database import get_db
from models import Resume
from schemas import ExportRequest
from services.export_service import generate_pdf, generate_docx, generate_txt

router = APIRouter(prefix="/api/export", tags=["export"])


@router.post("/download")
def export_resume(data: ExportRequest, db: Session = Depends(get_db)):
    """Export resume in PDF, DOCX, or TXT format."""
    resume = db.query(Resume).filter(Resume.id == data.resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    # Use final_content if available, otherwise current data
    resume_data = resume.final_content if resume.final_content else {
        "personal_info": resume.personal_info,
        "education": resume.education,
        "experience": resume.experience,
        "skills": resume.skills,
        "projects": resume.projects,
        "extra_info": resume.extra_info,
    }

    name = (resume_data.get("personal_info", {}).get("name", "resume") or "resume").replace(" ", "_")

    if data.format == "pdf":
        content = generate_pdf(resume_data)
        return Response(
            content=content,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{name}_ATS_Resume.pdf"'}
        )
    elif data.format == "docx":
        content = generate_docx(resume_data)
        return Response(
            content=content,
            media_type="application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            headers={"Content-Disposition": f'attachment; filename="{name}_ATS_Resume.docx"'}
        )
    elif data.format == "txt":
        content = generate_txt(resume_data)
        return Response(
            content=content,
            media_type="text/plain",
            headers={"Content-Disposition": f'attachment; filename="{name}_ATS_Resume.txt"'}
        )
    else:
        raise HTTPException(status_code=400, detail=f"Unsupported format: {data.format}. Use pdf, docx, or txt.")
