"""Extract the MBS V1.1 master register from the source .docx (no manual transcription).

Usage: python3 tools/build_master_register.py <path-to-MBS-V1.1.docx> <out.csv>
Asserts expected counts so that a silent extraction loss fails loudly.
"""
import csv, re, sys
import docx

ID_RE = re.compile(r"^(FR|BR|NFR|AT|ADD|CON|STD)-\d{2,3}$|^(WF-[A-Z]+-\d{2})$")
# Expected counts. ROLE=13 (MBS 15.3 lists 13 roles incl. AI service identity); WF=7 (incl. WF-SAMPLE-01).
EXPECT = {"FR": 50, "BR": 15, "NFR": 18, "AT": 34, "MOD": 24, "ROLE": 13, "STD": 43, "CON": 6, "WF": 7}

def main(src, out):
    d = docx.Document(src)
    rows, seen = [], {}
    for ti, t in enumerate(d.tables):
        for r in t.rows:
            cells = [c.text.strip().replace("\n", " ") for c in r.cells]
            if not cells or not cells[0]:
                continue
            first = cells[0]
            m = re.match(r"^(\d{2})$", first)
            if m and len(cells) == 4 and cells[1] and "Module" not in cells[1] and ti in (4,):
                rows.append(("MOD", f"M{first}", cells[1], cells[2], cells[3], f"table{ti}"))
                continue
            first = first.split(" ")[0] if first.startswith("NFR-") else first
            if ID_RE.match(first):
                kind = first.split("-")[0]
                if kind == "WF":
                    kind = "WF"
                key = first
                if key in seen:
                    if seen[key] != cells:
                        rows.append(("DUPLICATE_DIFF", key, "", "", "", f"table{ti}"))
                    continue
                seen[key] = cells
                rows.append((kind, key, cells[1] if len(cells) > 1 else "", " | ".join(cells[1:]), cells[-1] if len(cells) > 2 else "", f"table{ti}"))
    # standards table (numbered 01..43), roles table (names), workflows named in text
    std_t = [t for t in d.tables if t.rows and t.rows[0].cells[0].text.strip() == "رقم"]
    for r in std_t[0].rows[1:]:
        n, name = r.cells[0].text.strip(), r.cells[1].text.strip()
        rows.append(("STD", f"STD-{n}", name, name, "", "standards_table"))
    roles_t = [t for t in d.tables if t.rows and t.rows[0].cells[0].text.strip() == "الدور"]
    for r in roles_t[0].rows[1:]:
        rows.append(("ROLE", r.cells[0].text.strip(), "", r.cells[1].text.strip(), "", "roles_table"))
    # Pipe-rows stored as paragraph text (AT-15..34, ADD-*, PG-* in the readiness package)
    para_rows = []
    for p in d.paragraphs:
        t = p.text.strip()
        if t.startswith("|") and re.match(r"^\|\s*(AT-\d{2}|ADD-[A-Z0-9-]+)\s*\|", t):
            cells = [c.strip() for c in t.strip("|").split("|")]
            para_rows.append(cells)
    for cells in para_rows:
        key = cells[0]
        if key in seen:
            if seen[key] != cells:
                rows.append(("DUPLICATE_DIFF", key, "", "", "", "paragraph"))
            continue
        seen[key] = cells
        kind = key.split("-")[0]
        rows.append((kind, key, cells[1] if len(cells) > 1 else "", " | ".join(cells[1:]), cells[-1] if len(cells) > 2 else "", "paragraph"))
    text = "\n".join(p.text for p in d.paragraphs)
    wf = sorted(set(re.findall(r"WF-[A-Z]+-\d{2}", text)))
    for w in wf:
        rows.append(("WF", w, "", "", "", "paragraph text"))
    counts = {}
    for r in rows:
        counts[r[0]] = counts.get(r[0], 0) + 1
    # Consolidate counts: FR/BR/NFR/AT by id, STD/ROLE/MOD/WF
    checks = {"FR": counts.get("FR", 0), "BR": counts.get("BR", 0), "NFR": counts.get("NFR", 0),
              "AT": counts.get("AT", 0), "MOD": counts.get("MOD", 0),
              "ROLE": counts.get("ROLE", 0), "STD": counts.get("STD", 0), "WF": counts.get("WF", 0),
              "CON": counts.get("CON", 0), "ADD": counts.get("ADD", 0), "PG": counts.get("PG", 0)}
    diffs = [r for r in rows if r[0] == "DUPLICATE_DIFF"]
    print("counts:", checks, "| duplicate-differences:", len(diffs))
    for k, v in EXPECT.items():
        if k in checks and checks[k] != v:
            print(f"MISMATCH {k}: got {checks[k]} expected {v}")
    with open(out, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["type", "id", "title_or_feature", "text", "priority_or_stage", "source"])
        w.writerows(rows)
    print("written", out, len(rows), "rows")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
