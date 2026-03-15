from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime


# ─── Resume Data Schemas ───

class PersonalInfo(BaseModel):
    name: str = ""
    email: str = ""
    phone: str = ""
    linkedin: str = ""
    github: str = ""
    location: str = ""
    summary: str = ""


class Education(BaseModel):
    degree: str = ""
    university: str = ""
    year: str = ""
    gpa: str = ""
    details: str = ""


class Experience(BaseModel):
    company: str = ""
    role: str = ""
    start_date: str = ""
    end_date: str = ""
    bullets: list[str] = []


class Skill(BaseModel):
    category: str = ""  # e.g., "Programming", "Tools", "Soft Skills"
    items: list[str] = []


class Project(BaseModel):
    name: str = ""
    description: str = ""
    tech_stack: list[str] = []
    link: str = ""


class ExtraInfo(BaseModel):
    label: str = ""  # e.g., "Certifications", "Volunteer", "Languages"
    content: str = ""


# ─── Resume CRUD Schemas ───

class ResumeCreate(BaseModel):
    title: str = "My Resume"
    personal_info: PersonalInfo = PersonalInfo()
    education: list[Education] = []
    experience: list[Experience] = []
    skills: list[Skill] = []
    projects: list[Project] = []
    extra_info: list[ExtraInfo] = []


class ResumeUpdate(BaseModel):
    title: Optional[str] = None
    personal_info: Optional[PersonalInfo] = None
    education: Optional[list[Education]] = None
    experience: Optional[list[Experience]] = None
    skills: Optional[list[Skill]] = None
    projects: Optional[list[Project]] = None
    extra_info: Optional[list[ExtraInfo]] = None


class ResumeResponse(BaseModel):
    id: str
    title: str
    personal_info: dict
    education: list
    experience: list
    skills: list
    projects: list
    extra_info: list
    ai_suggestions: dict
    final_content: dict
    ats_score: Optional[float]
    ats_report: dict
    edit_count: int
    is_finalized: int
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ─── AI Schemas ───

class SuggestRequest(BaseModel):
    resume_id: str
    job_description: str = ""


class SuggestResponse(BaseModel):
    resume_id: str
    suggestions: dict  # structured diff: original vs suggested per section
    edit_count: int


class RefineRequest(BaseModel):
    resume_id: str
    user_edits: dict  # sections the user modified after seeing suggestions
    job_description: str = ""


class RefineResponse(BaseModel):
    resume_id: str
    refined_content: dict
    edit_count: int
    edits_remaining: int


class FinalizeRequest(BaseModel):
    resume_id: str
    job_description: str = ""


class FinalizeResponse(BaseModel):
    resume_id: str
    final_content: dict
    ats_score: float
    ats_report: dict
    is_ats_approved: bool


# ─── Payment Schemas ───

class PaymentCreateRequest(BaseModel):
    resume_id: str
    user_id: str


class PaymentCreateResponse(BaseModel):
    order_id: str
    amount: int
    currency: str
    razorpay_key_id: str


class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class PaymentVerifyResponse(BaseModel):
    status: str
    message: str


# ─── Upload Schema ───

class ParsedResumeResponse(BaseModel):
    personal_info: PersonalInfo
    education: list[Education]
    experience: list[Experience]
    skills: list[Skill]
    projects: list[Project]
    extra_info: list[ExtraInfo]


# ─── Export Schema ───

class ExportRequest(BaseModel):
    resume_id: str
    format: str = "pdf"  # pdf, docx, txt
