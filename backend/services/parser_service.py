"""Resume parser — Extract text from PDF/DOCX and convert to structured JSON."""
import json
import warnings
warnings.filterwarnings("ignore", category=FutureWarning, module="google")
from PyPDF2 import PdfReader
from docx import Document
from io import BytesIO
import google.generativeai as genai
import openai
from config import settings


def extract_text_from_pdf(file_bytes: bytes) -> str:
    """Extract text from a PDF file."""
    reader = PdfReader(BytesIO(file_bytes))
    text = ""
    for page in reader.pages:
        page_text = page.extract_text()
        if page_text:
            text += page_text + "\n"
    return text.strip()


def extract_text_from_docx(file_bytes: bytes) -> str:
    """Extract text from a DOCX file."""
    doc = Document(BytesIO(file_bytes))
    text = "\n".join([para.text for para in doc.paragraphs if para.text.strip()])
    return text.strip()


def parse_resume_text_to_json(text: str) -> dict:
    """Use OpenAI to parse raw resume text into structured JSON."""
    client = openai.OpenAI(api_key=settings.OPENAI_API_KEY)

    prompt = f"""You are a resume parser. Convert this raw resume text into structured JSON.

RAW RESUME TEXT:
{text}

Return JSON with this EXACT structure:
{{
    "personal_info": {{
        "name": "",
        "email": "",
        "phone": "",
        "linkedin": "",
        "github": "",
        "location": "",
        "summary": ""
    }},
    "education": [
        {{
            "degree": "",
            "university": "",
            "year": "",
            "gpa": "",
            "details": ""
        }}
    ],
    "experience": [
        {{
            "company": "",
            "role": "",
            "start_date": "",
            "end_date": "",
            "bullets": ["bullet1", "bullet2"]
        }}
    ],
    "skills": [
        {{
            "category": "category name",
            "items": ["skill1", "skill2"]
        }}
    ],
    "projects": [
        {{
            "name": "",
            "description": "",
            "tech_stack": [],
            "link": ""
        }}
    ],
    "extra_info": [
        {{
            "label": "section name",
            "content": "content"
        }}
    ]
}}

Extract ALL information from the resume. If a field is not found, leave it empty.
Respond with ONLY the JSON.
"""

    try:
        response = client.chat.completions.create(
            model=settings.SUGGESTION_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=4096,
            response_format={"type": "json_object"}
        )
        return json.loads(response.choices[0].message.content)
    except Exception as e:
        return {"error": str(e)}
