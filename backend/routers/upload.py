from fastapi import APIRouter, UploadFile, File, HTTPException
from schemas import ParsedResumeResponse
from services.parser_service import extract_text_from_pdf, extract_text_from_docx, parse_resume_text_to_json

router = APIRouter(prefix="/api/upload", tags=["upload"])


@router.post("/parse", response_model=ParsedResumeResponse)
async def parse_uploaded_resume(file: UploadFile = File(...)):
    """
    Upload a PDF or DOCX resume → extract text → parse into structured JSON.
    """
    if not file.filename:
        raise HTTPException(status_code=400, detail="No file uploaded")

    ext = file.filename.lower().rsplit(".", 1)[-1] if "." in file.filename else ""
    if ext not in ("pdf", "docx"):
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported")

    file_bytes = await file.read()

    # Extract text
    if ext == "pdf":
        text = extract_text_from_pdf(file_bytes)
    else:
        text = extract_text_from_docx(file_bytes)

    if not text.strip():
        raise HTTPException(status_code=400, detail="Could not extract text from the uploaded file")

    # Parse to structured JSON using AI
    parsed = parse_resume_text_to_json(text)

    if "error" in parsed:
        raise HTTPException(status_code=500, detail=f"Parsing error: {parsed['error']}")

    return parsed
