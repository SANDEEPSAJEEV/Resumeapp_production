"""Export service — Generate PDF, DOCX, and TXT from resume data."""
import os
import json
from io import BytesIO
from jinja2 import Environment, FileSystemLoader
from docx import Document
from docx.shared import Pt, Inches
from docx.enum.text import WD_ALIGN_PARAGRAPH

TEMPLATE_DIR = os.path.join(os.path.dirname(__file__), "..", "templates")


def generate_pdf(resume_data: dict) -> bytes:
    """Generate an ATS-friendly PDF from resume data using WeasyPrint."""
    html_content = _render_html(resume_data)
    try:
        from weasyprint import HTML
        pdf_bytes = HTML(string=html_content).write_pdf()
        return pdf_bytes
    except ImportError:
        # Fallback: return HTML if WeasyPrint is not installed
        return html_content.encode("utf-8")


def generate_docx(resume_data: dict) -> bytes:
    """Generate an ATS-friendly DOCX from resume data."""
    doc = Document()

    # Set default font
    style = doc.styles["Normal"]
    font = style.font
    font.name = "Calibri"
    font.size = Pt(11)

    personal = resume_data.get("personal_info", {})

    # Name
    name_para = doc.add_heading(personal.get("name", ""), level=0)
    name_para.alignment = WD_ALIGN_PARAGRAPH.CENTER

    # Contact info
    contact_parts = []
    if personal.get("email"):
        contact_parts.append(personal["email"])
    if personal.get("phone"):
        contact_parts.append(personal["phone"])
    if personal.get("location"):
        contact_parts.append(personal["location"])
    if personal.get("linkedin"):
        contact_parts.append(personal["linkedin"])
    if personal.get("github"):
        contact_parts.append(personal["github"])

    if contact_parts:
        contact_para = doc.add_paragraph(" | ".join(contact_parts))
        contact_para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        contact_para.style.font.size = Pt(10)

    # Summary
    if personal.get("summary"):
        doc.add_heading("Professional Summary", level=1)
        doc.add_paragraph(personal["summary"])

    # Experience
    experience = resume_data.get("experience", [])
    if experience:
        doc.add_heading("Experience", level=1)
        for exp in experience:
            role_company = f"{exp.get('role', '')} — {exp.get('company', '')}"
            dates = f"{exp.get('start_date', '')} - {exp.get('end_date', '')}"
            p = doc.add_paragraph()
            run = p.add_run(role_company)
            run.bold = True
            p.add_run(f"  |  {dates}")
            for bullet in exp.get("bullets", []):
                doc.add_paragraph(bullet, style="List Bullet")

    # Education
    education = resume_data.get("education", [])
    if education:
        doc.add_heading("Education", level=1)
        for edu in education:
            degree_uni = f"{edu.get('degree', '')} — {edu.get('university', '')}"
            p = doc.add_paragraph()
            run = p.add_run(degree_uni)
            run.bold = True
            if edu.get("year"):
                p.add_run(f"  |  {edu['year']}")
            if edu.get("gpa"):
                p.add_run(f"  |  GPA: {edu['gpa']}")
            if edu.get("details"):
                doc.add_paragraph(edu["details"])

    # Skills
    skills = resume_data.get("skills", [])
    if skills:
        doc.add_heading("Skills", level=1)
        for skill_group in skills:
            category = skill_group.get("category", "")
            items = ", ".join(skill_group.get("items", []))
            p = doc.add_paragraph()
            run = p.add_run(f"{category}: ")
            run.bold = True
            p.add_run(items)

    # Projects
    projects = resume_data.get("projects", [])
    if projects:
        doc.add_heading("Projects", level=1)
        for proj in projects:
            p = doc.add_paragraph()
            run = p.add_run(proj.get("name", ""))
            run.bold = True
            tech = ", ".join(proj.get("tech_stack", []))
            if tech:
                p.add_run(f" [{tech}]")
            if proj.get("description"):
                doc.add_paragraph(proj["description"])
            if proj.get("link"):
                doc.add_paragraph(f"Link: {proj['link']}")

    # Extra info
    extra = resume_data.get("extra_info", [])
    for item in extra:
        if item.get("label") and item.get("content"):
            doc.add_heading(item["label"], level=1)
            doc.add_paragraph(item["content"])

    # Save to bytes
    buffer = BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


def generate_txt(resume_data: dict) -> str:
    """Generate a plain text version of the resume."""
    lines = []
    personal = resume_data.get("personal_info", {})

    # Header
    lines.append(personal.get("name", "").upper())
    lines.append("=" * 60)
    contact = []
    for field in ["email", "phone", "location", "linkedin", "github"]:
        if personal.get(field):
            contact.append(personal[field])
    if contact:
        lines.append(" | ".join(contact))
    lines.append("")

    # Summary
    if personal.get("summary"):
        lines.append("PROFESSIONAL SUMMARY")
        lines.append("-" * 40)
        lines.append(personal["summary"])
        lines.append("")

    # Experience
    experience = resume_data.get("experience", [])
    if experience:
        lines.append("EXPERIENCE")
        lines.append("-" * 40)
        for exp in experience:
            lines.append(f"{exp.get('role', '')} — {exp.get('company', '')}")
            lines.append(f"{exp.get('start_date', '')} - {exp.get('end_date', '')}")
            for bullet in exp.get("bullets", []):
                lines.append(f"  • {bullet}")
            lines.append("")

    # Education
    education = resume_data.get("education", [])
    if education:
        lines.append("EDUCATION")
        lines.append("-" * 40)
        for edu in education:
            line = f"{edu.get('degree', '')} — {edu.get('university', '')}"
            if edu.get("year"):
                line += f"  |  {edu['year']}"
            if edu.get("gpa"):
                line += f"  |  GPA: {edu['gpa']}"
            lines.append(line)
            if edu.get("details"):
                lines.append(f"  {edu['details']}")
        lines.append("")

    # Skills
    skills = resume_data.get("skills", [])
    if skills:
        lines.append("SKILLS")
        lines.append("-" * 40)
        for sg in skills:
            items = ", ".join(sg.get("items", []))
            lines.append(f"{sg.get('category', '')}: {items}")
        lines.append("")

    # Projects
    projects = resume_data.get("projects", [])
    if projects:
        lines.append("PROJECTS")
        lines.append("-" * 40)
        for proj in projects:
            tech = ", ".join(proj.get("tech_stack", []))
            lines.append(f"{proj.get('name', '')} [{tech}]")
            if proj.get("description"):
                lines.append(f"  {proj['description']}")
            if proj.get("link"):
                lines.append(f"  {proj['link']}")
            lines.append("")

    # Extra
    for item in resume_data.get("extra_info", []):
        if item.get("label") and item.get("content"):
            lines.append(item["label"].upper())
            lines.append("-" * 40)
            lines.append(item["content"])
            lines.append("")

    return "\n".join(lines)


def _render_html(resume_data: dict) -> str:
    """Render resume as HTML using Jinja2 template."""
    try:
        env = Environment(loader=FileSystemLoader(TEMPLATE_DIR))
        template = env.get_template("resume_template.html")
        return template.render(resume=resume_data)
    except Exception:
        # Inline fallback template
        return _fallback_html(resume_data)


def _fallback_html(resume_data: dict) -> str:
    """Inline HTML template as fallback."""
    personal = resume_data.get("personal_info", {})
    html = f"""<!DOCTYPE html>
<html><head><meta charset="utf-8">
<style>
body {{ font-family: 'Calibri', 'Arial', sans-serif; margin: 40px; color: #1a1a1a; font-size: 11pt; line-height: 1.5; }}
h1 {{ text-align: center; font-size: 22pt; margin-bottom: 4px; color: #1a1a1a; }}
.contact {{ text-align: center; font-size: 10pt; color: #444; margin-bottom: 16px; }}
h2 {{ font-size: 13pt; border-bottom: 1.5px solid #333; padding-bottom: 3px; margin-top: 16px; text-transform: uppercase; letter-spacing: 1px; }}
.exp-header {{ display: flex; justify-content: space-between; margin-bottom: 2px; }}
.exp-header strong {{ font-size: 11pt; }}
.exp-header span {{ font-size: 10pt; color: #555; }}
ul {{ margin: 4px 0 12px 20px; padding: 0; }}
li {{ margin-bottom: 3px; }}
.skills-row {{ margin-bottom: 4px; }}
.skills-row strong {{ }}
</style></head><body>
<h1>{personal.get('name', '')}</h1>
<div class="contact">
{' | '.join(filter(None, [personal.get('email'), personal.get('phone'), personal.get('location'), personal.get('linkedin'), personal.get('github')]))}
</div>
"""

    if personal.get("summary"):
        html += f"<h2>Professional Summary</h2><p>{personal['summary']}</p>"

    experience = resume_data.get("experience", [])
    if experience:
        html += "<h2>Experience</h2>"
        for exp in experience:
            html += f"""<div class="exp-header"><strong>{exp.get('role','')} — {exp.get('company','')}</strong><span>{exp.get('start_date','')} - {exp.get('end_date','')}</span></div><ul>"""
            for b in exp.get("bullets", []):
                html += f"<li>{b}</li>"
            html += "</ul>"

    education = resume_data.get("education", [])
    if education:
        html += "<h2>Education</h2>"
        for edu in education:
            html += f"<p><strong>{edu.get('degree','')} — {edu.get('university','')}</strong>"
            if edu.get("year"):
                html += f" | {edu['year']}"
            if edu.get("gpa"):
                html += f" | GPA: {edu['gpa']}"
            html += "</p>"
            if edu.get("details"):
                html += f"<p>{edu['details']}</p>"

    skills = resume_data.get("skills", [])
    if skills:
        html += "<h2>Skills</h2>"
        for sg in skills:
            items = ", ".join(sg.get("items", []))
            html += f'<div class="skills-row"><strong>{sg.get("category","")}:</strong> {items}</div>'

    projects = resume_data.get("projects", [])
    if projects:
        html += "<h2>Projects</h2>"
        for proj in projects:
            tech = ", ".join(proj.get("tech_stack", []))
            html += f"<p><strong>{proj.get('name','')}</strong>"
            if tech:
                html += f" [{tech}]"
            html += "</p>"
            if proj.get("description"):
                html += f"<p>{proj['description']}</p>"

    for item in resume_data.get("extra_info", []):
        if item.get("label") and item.get("content"):
            html += f"<h2>{item['label']}</h2><p>{item['content']}</p>"

    html += "</body></html>"
    return html
