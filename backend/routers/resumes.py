from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from database import get_db
from models import Resume, User
from schemas import ResumeCreate, ResumeUpdate, ResumeResponse
import uuid

router = APIRouter(prefix="/api/resumes", tags=["resumes"])


def get_or_create_user(db: Session, user_id: str = None):
    """Get or create a simple user for MVP."""
    if user_id:
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            return user
    user = User(id=user_id or str(uuid.uuid4()))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.post("/", response_model=ResumeResponse)
def create_resume(data: ResumeCreate, user_id: str = None, db: Session = Depends(get_db)):
    user = get_or_create_user(db, user_id)
    resume = Resume(
        id=str(uuid.uuid4()),
        user_id=user.id,
        title=data.title,
        personal_info=data.personal_info.model_dump(),
        education=[e.model_dump() for e in data.education],
        experience=[e.model_dump() for e in data.experience],
        skills=[s.model_dump() for s in data.skills],
        projects=[p.model_dump() for p in data.projects],
        extra_info=[ei.model_dump() for ei in data.extra_info],
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)
    return resume


@router.get("/", response_model=list[ResumeResponse])
def list_resumes(user_id: str = None, db: Session = Depends(get_db)):
    query = db.query(Resume)
    if user_id:
        query = query.filter(Resume.user_id == user_id)
    return query.order_by(Resume.updated_at.desc()).all()


@router.get("/{resume_id}", response_model=ResumeResponse)
def get_resume(resume_id: str, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume


@router.put("/{resume_id}", response_model=ResumeResponse)
def update_resume(resume_id: str, data: ResumeUpdate, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")

    if data.title is not None:
        resume.title = data.title
    if data.personal_info is not None:
        resume.personal_info = data.personal_info.model_dump()
    if data.education is not None:
        resume.education = [e.model_dump() for e in data.education]
    if data.experience is not None:
        resume.experience = [e.model_dump() for e in data.experience]
    if data.skills is not None:
        resume.skills = [s.model_dump() for s in data.skills]
    if data.projects is not None:
        resume.projects = [p.model_dump() for p in data.projects]
    if data.extra_info is not None:
        resume.extra_info = [ei.model_dump() for ei in data.extra_info]

    db.commit()
    db.refresh(resume)
    return resume


@router.delete("/{resume_id}")
def delete_resume(resume_id: str, db: Session = Depends(get_db)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    db.delete(resume)
    db.commit()
    return {"message": "Resume deleted"}
