"""
AI Service — Three-Stage Pipeline
Stage 1 & 2: Gemini 2.0 Flash (suggestions + edit refinement)
Stage 3: Claude 3.5 Sonnet (final premium generation)
Stage 4: GPT-4o (ATS Judge)
"""
import json
import warnings
warnings.filterwarnings("ignore", category=FutureWarning, module="google")
import google.generativeai as genai
import anthropic
import openai
from config import settings


# ─── Initialize Clients ───

def _init_gemini():
    genai.configure(api_key=settings.GOOGLE_API_KEY)
    return genai.GenerativeModel(settings.SUGGESTION_MODEL)

def _init_anthropic():
    return anthropic.Anthropic(api_key=settings.ANTHROPIC_API_KEY)

def _init_openai():
    return openai.OpenAI(api_key=settings.OPENAI_API_KEY)


# ─── Helper: Safe JSON parse ───

def _parse_json_response(text: str) -> dict:
    """Extract JSON from LLM response, handling markdown code blocks."""
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        lines = lines[1:]  # remove opening ```json
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines)
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        return {"raw_response": text}


# ═══════════════════════════════════════════
# STAGE 1: Generate Suggestions (Gemini Flash)
# ═══════════════════════════════════════════

def generate_suggestions(resume_data: dict, job_description: str = "") -> dict:
    """
    Takes raw resume data, returns ATS-optimized suggestions
    with a diff showing what was changed/added/removed.
    """
    client = _init_openai()

    jd_context = ""
    if job_description:
        jd_context = f"""
TARGET JOB DESCRIPTION:
{job_description}

Optimize the resume specifically for this job description. Extract key requirements and ensure the resume matches them.
"""

    prompt = f"""You are an expert ATS resume optimizer. Analyze the following resume data and provide specific, actionable suggestions to make it 100% ATS-compatible.

{jd_context}

RESUME DATA:
{json.dumps(resume_data, indent=2)}

RULES:
- Use strong action verbs (Developed, Implemented, Architected, Optimized, Led, etc.)
- Add quantifiable metrics and impact where possible (e.g., "improved by 35%")
- Use industry-standard keywords
- Keep bullet points concise (1-2 lines each)
- Use STAR method (Situation, Task, Action, Result)
- Ensure proper section ordering
- Optimize summary/objective for ATS scanning

Return a JSON response with this EXACT structure:
{{
    "personal_info": {{
        "summary": {{
            "original": "original summary text",
            "suggested": "improved summary text",
            "change_type": "modified"
        }}
    }},
    "experience": [
        {{
            "company": "company name",
            "role": "role name",
            "bullets": [
                {{
                    "original": "original bullet text",
                    "suggested": "improved bullet text",
                    "change_type": "modified"
                }}
            ],
            "new_bullets": [
                {{
                    "suggested": "new bullet to add",
                    "change_type": "added"
                }}
            ]
        }}
    ],
    "skills": {{
        "missing_keywords": ["keyword1", "keyword2"],
        "suggested_categories": [
            {{
                "category": "category name",
                "items": ["skill1", "skill2"]
            }}
        ]
    }},
    "projects": [
        {{
            "name": "project name",
            "original_description": "original",
            "suggested_description": "improved",
            "change_type": "modified"
        }}
    ],
    "overall_tips": [
        "tip 1",
        "tip 2"
    ]
}}

Respond with ONLY the JSON, no other text.
"""

    try:
        response = client.chat.completions.create(
            model=settings.SUGGESTION_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            max_tokens=2048,
            response_format={"type": "json_object"}
        )
        return _parse_json_response(response.choices[0].message.content)
    except Exception as e:
        return {
            "error": str(e),
            "overall_tips": ["AI service temporarily unavailable. Please try again."]
        }


# ═══════════════════════════════════════════
# STAGE 2: Process User Edits (Gemini Flash)
# ═══════════════════════════════════════════

def process_user_edits(resume_data: dict, user_edits: dict, job_description: str = "") -> dict:
    """
    Takes the resume data + user edits (accepted, rejected, modified, added content)
    and produces a refined version respecting all user choices.
    """
    client = _init_openai()

    jd_context = ""
    if job_description:
        jd_context = f"\nTARGET JOB DESCRIPTION:\n{job_description}\n"

    prompt = f"""You are an expert ATS resume optimizer. The user has reviewed AI suggestions and made their own edits. Your job is to refine the resume while STRICTLY respecting the user's decisions.

{jd_context}

CURRENT RESUME DATA:
{json.dumps(resume_data, indent=2)}

USER EDITS (these are the user's modifications — respect them completely):
{json.dumps(user_edits, indent=2)}

CRITICAL RULES:
1. If the user REMOVED an AI suggestion → DO NOT add it back
2. If the user ADDED new content → refine and optimize it for ATS, but keep the core meaning
3. If the user MODIFIED text → improve only the grammar and ATS-friendliness, keep their intent
4. If the user ACCEPTED a suggestion → keep it as-is
5. Use strong action verbs and quantifiable metrics
6. Maintain ATS-compatible formatting

Return a JSON response with the complete refined resume data in this structure:
{{
    "personal_info": {{
        "name": "...",
        "email": "...",
        "phone": "...",
        "linkedin": "...",
        "github": "...",
        "location": "...",
        "summary": "..."
    }},
    "education": [...],
    "experience": [
        {{
            "company": "...",
            "role": "...",
            "start_date": "...",
            "end_date": "...",
            "bullets": ["bullet1", "bullet2"]
        }}
    ],
    "skills": [
        {{
            "category": "...",
            "items": ["skill1", "skill2"]
        }}
    ],
    "projects": [...],
    "extra_info": [...],
    "suggestions_for_next_round": [
        {{
            "section": "section name",
            "suggestion": "what could be improved",
            "change_type": "modified"
        }}
    ]
}}

Respond with ONLY the JSON, no other text.
"""

    try:
        response = client.chat.completions.create(
            model=settings.SUGGESTION_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.7,
            max_tokens=4096,
            response_format={"type": "json_object"}
        )
        return _parse_json_response(response.choices[0].message.content)
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════════
# STAGE 3: Final Generation (Claude 3.5 Sonnet)
# ═══════════════════════════════════════════════

def generate_final_resume(resume_data: dict, job_description: str = "") -> dict:
    """
    Premium final generation using GPT-4o.
    Maximum quality, no cost concern. 100% ATS-perfect output.
    """
    client = _init_openai()

    jd_context = ""
    if job_description:
        jd_context = f"""
TARGET JOB DESCRIPTION:
{job_description}

This resume must be PERFECTLY tailored to this job description. Every keyword, skill, and requirement
from the JD must be intelligently woven into the resume.
"""

    prompt = f"""You are a world-class career consultant and ATS optimization expert with 20 years of experience.
Your task is to produce the ABSOLUTE BEST version of this resume — premium quality that justifies a paid service.

{jd_context}

RESUME DATA TO OPTIMIZE:
{json.dumps(resume_data, indent=2)}

REQUIREMENTS — EVERY bullet point must have:
1. STRONG ACTION VERB start (Spearheaded, Architected, Engineered, Orchestrated, Pioneered, etc.)
2. QUANTIFIABLE IMPACT (%, $, users, time saved, efficiency gained)
3. TECHNICAL SPECIFICITY (name actual technologies, methodologies, frameworks)
4. RESULT-ORIENTED ending (what was the business impact?)
5. STAR METHOD structure (Situation → Task → Action → Result)

PROFESSIONAL SUMMARY must:
- Be 3-4 lines maximum
- Include years of experience
- Mention 3-4 key specializations
- Include 2-3 industry keywords
- Sound natural, not robotic

SKILLS must:
- Be organized by category
- Include all keywords from the job description
- Use industry-standard terminology

OUTPUT FORMAT — Return a JSON with this EXACT structure:
{{
    "personal_info": {{
        "name": "...",
        "email": "...",
        "phone": "...",
        "linkedin": "...",
        "github": "...",
        "location": "...",
        "summary": "..."
    }},
    "education": [
        {{
            "degree": "...",
            "university": "...",
            "year": "...",
            "gpa": "...",
            "details": "..."
        }}
    ],
    "experience": [
        {{
            "company": "...",
            "role": "...",
            "start_date": "...",
            "end_date": "...",
            "bullets": ["bullet1", "bullet2", "bullet3"]
        }}
    ],
    "skills": [
        {{
            "category": "...",
            "items": ["skill1", "skill2"]
        }}
    ],
    "projects": [
        {{
            "name": "...",
            "description": "...",
            "tech_stack": ["tech1", "tech2"],
            "link": "..."
        }}
    ],
    "extra_info": [
        {{
            "label": "...",
            "content": "..."
        }}
    ]
}}

Respond with ONLY the JSON. This resume must be PERFECT.
"""

    try:
        response = client.chat.completions.create(
            model=settings.FINAL_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.3,
            max_tokens=4096,
            response_format={"type": "json_object"}
        )
        return _parse_json_response(response.choices[0].message.content)
    except Exception as e:
        return {"error": str(e)}


# ═══════════════════════════════════════════
# STAGE 4: ATS Judge (GPT-4o)
# ═══════════════════════════════════════════

def judge_ats_compliance(resume_data: dict, job_description: str = "") -> dict:
    """
    GPT-4o acts as an ATS Judge — scores the resume and identifies any issues.
    If score < 95%, returns specific fixes needed.
    """
    client = _init_openai()

    jd_context = ""
    if job_description:
        jd_context = f"\nTARGET JOB DESCRIPTION:\n{job_description}\n"

    prompt = f"""You are an ATS (Applicant Tracking System) Judge. Your job is to rigorously analyze this resume
for ATS compatibility and provide a detailed score.

{jd_context}

RESUME TO JUDGE:
{json.dumps(resume_data, indent=2)}

Score the resume on these factors (total 100 points):

1. KEYWORD MATCH (40 points)
   - Does it contain relevant industry keywords?
   - Are job description keywords present?
   - Are skills matched to requirements?

2. EXPERIENCE IMPACT (30 points)
   - Do bullets start with strong action verbs?
   - Are achievements quantified with metrics?
   - Is STAR method used?
   - Is there clear business impact?

3. FORMATTING COMPLIANCE (20 points)
   - Are sections clearly labeled?
   - Is the structure ATS-parseable?
   - No complex formatting issues?
   - Standard section names used?

4. SKILLS COVERAGE (10 points)
   - Are skills comprehensive?
   - Are they categorized properly?
   - Do they match industry standards?

Return a JSON with this EXACT structure:
{{
    "overall_score": 85,
    "is_approved": false,
    "breakdown": {{
        "keyword_match": {{
            "score": 35,
            "max": 40,
            "details": "explanation"
        }},
        "experience_impact": {{
            "score": 25,
            "max": 30,
            "details": "explanation"
        }},
        "formatting": {{
            "score": 18,
            "max": 20,
            "details": "explanation"
        }},
        "skills_coverage": {{
            "score": 7,
            "max": 10,
            "details": "explanation"
        }}
    }},
    "issues": [
        {{
            "severity": "high",
            "section": "experience",
            "issue": "description of issue",
            "fix": "how to fix it"
        }}
    ],
    "fixes_applied": [],
    "improved_sections": {{}}
}}

If the score is below 95, also include in "improved_sections" the fixed version of any problematic
sections that would bring the score above 95. Use the same structure as the original resume data.

Respond with ONLY the JSON.
"""

    try:
        response = client.chat.completions.create(
            model=settings.JUDGE_MODEL,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.2,
            max_tokens=4096,
            response_format={"type": "json_object"}
        )
        return _parse_json_response(response.choices[0].message.content)
    except Exception as e:
        return {"error": str(e), "overall_score": 0, "is_approved": False}


# ═══════════════════════════════════════════
# FULL PIPELINE: Finalize + Judge + Auto-Fix
# ═══════════════════════════════════════════

def full_finalize_pipeline(resume_data: dict, job_description: str = "") -> dict:
    """
    Runs the complete finalization pipeline:
    1. Claude generates premium resume
    2. GPT-4o judges ATS compliance
    3. If score < 95%, apply fixes and re-judge (max 3 attempts)
    """
    # Stage 1: Claude generates final resume
    final_resume = generate_final_resume(resume_data, job_description)
    if "error" in final_resume:
        return {"error": final_resume["error"]}

    # Stage 2: GPT-4o judges
    max_attempts = 3
    for attempt in range(max_attempts):
        judgment = judge_ats_compliance(final_resume, job_description)

        if "error" in judgment:
            return {"error": judgment["error"]}

        score = judgment.get("overall_score", 0)
        is_approved = score >= settings.ATS_PASS_THRESHOLD

        if is_approved:
            return {
                "final_content": final_resume,
                "ats_score": score,
                "ats_report": judgment,
                "is_ats_approved": True,
                "attempts": attempt + 1
            }

        # Apply fixes from the judge
        improved = judgment.get("improved_sections", {})
        if improved:
            for section, content in improved.items():
                if section in final_resume:
                    final_resume[section] = content

    # Return best result after max attempts
    return {
        "final_content": final_resume,
        "ats_score": judgment.get("overall_score", 0),
        "ats_report": judgment,
        "is_ats_approved": judgment.get("overall_score", 0) >= settings.ATS_PASS_THRESHOLD,
        "attempts": max_attempts
    }
