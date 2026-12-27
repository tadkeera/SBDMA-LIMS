"""Builds docs/LAB_REVIEW_REQUEST.docx from docs/LAB_REVIEW_REQUEST.md (same content, reply cells left blank).
Agent proposals stay labelled as NOT lab-confirmed. Nothing here is a lab answer."""
import re
from docx import Document
from docx.shared import Pt
from docx.enum.text import WD_ALIGN_PARAGRAPH

SRC = "docs/LAB_REVIEW_REQUEST.md"
OUT = "docs/LAB_REVIEW_REQUEST.docx"

def add_table(doc, rows):
    header = rows[0]
    body = rows[2:]  # rows[1] is the markdown separator
    t = doc.add_table(rows=1, cols=len(header))
    t.style = "Table Grid"
    for i, h in enumerate(header):
        cell = t.rows[0].cells[i]
        cell.text = h
        for r in cell.paragraphs[0].runs:
            r.bold = True
    for row in body:
        cells = t.add_row().cells
        for i, v in enumerate(row[: len(header)]):
            cells[i].text = v
    doc.add_paragraph()

def main():
    doc = Document()
    style = doc.styles["Normal"]
    style.font.name = "Arial"
    style.font.size = Pt(10)
    lines = open(SRC, encoding="utf-8").read().splitlines()
    buf = []
    def flush_table():
        nonlocal buf
        if buf:
            rows = [[c.strip() for c in ln.strip().strip("|").split("|")] for ln in buf]
            add_table(doc, rows)
            buf = []
    for ln in lines:
        if ln.startswith("|"):
            buf.append(ln)
            continue
        flush_table()
        if not ln.strip():
            continue
        if ln.startswith("# "):
            doc.add_heading(ln[2:], level=0)
        elif ln.startswith("## "):
            doc.add_heading(ln[3:], level=1)
        elif ln.startswith("- "):
            doc.add_paragraph(ln[2:], style="List Bullet")
        else:
            m = re.match(r"^(\d+)\. (.*)", ln)
            if m:
                doc.add_paragraph(f"{m.group(1)}. {m.group(2)}")
            else:
                doc.add_paragraph(ln)
    flush_table()
    # reply table for items 1 to 7 (question text copied from the request; reply column left blank)
    doc.add_heading("Reply sheet: items 1 to 7 (lab completes the last column)", level=1)
    questions = []
    for ln in lines:
        m = re.match(r"^(\d+)\. (.*)", ln)
        if m and int(m.group(1)) <= 7:
            questions.append((m.group(1), m.group(2)))
    t = doc.add_table(rows=1, cols=3)
    t.style = "Table Grid"
    for i, h in enumerate(["Item", "Question", "Lab answer (lab to complete)"]):
        t.rows[0].cells[i].text = h
        for r in t.rows[0].cells[i].paragraphs[0].runs:
            r.bold = True
    for num, q in questions:
        cells = t.add_row().cells
        cells[0].text = num
        cells[1].text = q
        cells[2].text = ""
    doc.add_paragraph()
    doc.add_page_break()
    doc.add_heading("Reviewer details (to be completed by the lab)", level=1)
    for label in ["Reviewer name:", "Role:", "Date:", "Signature (lab, not agent):"]:
        p = doc.add_paragraph(label + " ________________________________")
    doc.add_paragraph("Status of this document: sent for review. Not a lab answer until the lab completes the reply cells and returns it.")
    doc.save(OUT)
    print("wrote", OUT)

if __name__ == "__main__":
    main()
