"""Generate Phase 6 SQL from MBS V1.1 key-field tables (DEC-29, DEC-30).
Source: /home/user/work/SBDMA_extracted/*.docx (table 13 = 52 core entities)
        /home/user/work/text/*.txt lines 492-546 (Readiness §5.1-5.6 extension entities)
Output: supabase/migrations/*.sql, tests/db/integrity_tests.sql
Conventions: every table has id uuid PK, created_at/by, updated_at, version (optimistic lock).
All identifiers are double-quoted. Free Supabase plan only.
"""
import re, docx, pathlib, sys

ROOT = pathlib.Path("/home/user/repo")
DOCX = "/home/user/work/SBDMA_extracted/SBDMA-LIMS_Master_Build_Specification_V1.1-1.docx"
TXT = "/home/user/work/text/SBDMA-LIMS_Master_Build_Specification_V1.1-1.docx.txt"

# ---------- 1. read sources ----------
d = docx.Document(DOCX)
core = []  # (table_name_raw, purpose, fields_raw)
for r in d.tables[13].rows[1:]:
    c = [x.text.replace("\n", " ").strip() for x in r.cells]
    core.append((c[0], c[1], c[2]))

L = open(TXT, encoding="utf-8").read().split("\n")
ext = []
sect = ""
for l in L[491:546]:
    m = re.match(r"^(5\.\d) (.*)", l)
    if m:
        sect = m.group(1); continue
    if l.startswith("|") and not l.startswith("|---") and not l.startswith("| Entity"):
        c = [x.strip() for x in l.strip().strip("|").split("|")]
        if len(c) == 3:
            ext.append((c[0], c[1], c[2], sect))

# ---------- 2. overrides ----------
# grouped rows in the source (one row, several tables): explicit column lists
GROUP_OVERRIDE = {
    "roles": "code, name, description",
    "permissions": "code, resource, action, scope",
    "user_roles": "user_id, role_id, scope_type, scope_id",
    "role_permissions": "role_id, permission_id",
    "reagents": "code, name",
    "reagent_lots": "reagent_id, lot_no, opened_at, expiry_at, status",
    "reference_standards": "code, name, potency",
    "standard_lots": "standard_id, lot_no, valid_until, coa_document_id",
    "deviations": "quality_event_id, description, severity, status",
    "capa_actions": "deviation_id, action, owner_id, due_date, status",
}
# source prose -> columns
PROSE = {
    "effective dates": "effective_from, effective_to",
    "effective_dates": "effective_from, effective_to",
    "approval": "approval_status",
    "time": "occurred_at",
    "numeric/text value": "value",
    "text value": "value",
    "numeric value": "value",
    "parameter": "parameter",
}
# extra business-key tokens that must be unique within the demo
UNIQUE_TOKENS = {"sample_no", "request_no", "certificate_no", "asset_code", "username", "code"}
UNIQUE_CODE_TABLES = {"organizations", "sites", "products", "test_definitions", "specifications",
                      "requesters", "workflow_definitions", "units_of_measure", "reagents",
                      "reference_standards", "chromatography_columns", "roles", "permissions",
                      "training_courses", "eln_templates", "regulatory_sources", "custody_condition_codes",
                      "ai_model_registry", "locations", "departments", "manufacturers", "instruments",
                      "test_methods", "stability_studies"}
# id tokens that point to users / documents / other entities where names differ
USER_TOKENS = {"author_id", "user_id", "actor_id", "analyst_id", "signer_id", "reviewer_id", "assignee_id",
               "manager_id", "owner_id", "recipient_id", "requested_by", "created_by", "updated_by",
               "approved_by", "released_by", "received_by", "entered_by", "resolved_by", "granted_by",
               "acknowledged_by", "executed_by", "from_user_id", "to_user_id", "actor_user_id",
               "owner", "reviewer", "approved_by", "closed_by"}
DOC_TOKENS = {"file_id", "document_id", "sop_document_id", "certificate_file_id", "evidence_file_id",
              "coa_document_id", "storage_key"}
ALIAS = {"spec_version_id": "specification_versions", "specification_id": "specifications",
         "standard_id": "reference_standards", "reagent_id": "reagents", "column_id": "chromatography_columns",
         "unit_id": "units_of_measure", "from_location_id": "locations", "to_location_id": "locations",
         "location_id": "locations", "from_location": "locations", "to_location": "locations",
         "control_lot_id": None, "parent_sample_id": "samples", "child_sample_id": "samples",
         "requester_id": "requesters", "analyst_id": "users", "method_version_id": "method_versions",
         "test_method_version_id": "method_versions", "test_id": "test_definitions",
         "protocol_id": None, "condition_id": None, "study_id": "stability_studies",
         "product_id": "products", "batch_id": "batches", "instance_id": "workflow_instances",
         "workflow_id": "workflow_definitions", "record_id": None, "identity_provider_id": None,
         "capa_id": None, "resource_id": None, "entity_id": None, "queue_item_id": "sync_queue_items",
         "device_id": "sync_devices", "conflict_id": "sync_conflicts", "edition_id": "regulatory_editions",
         "source_id": None, "chunk_id": "ai_chunks", "message_id": "ai_messages", "session_id": "ai_sessions",
         "reference_id": "regulatory_references", "project_id": "validation_projects",
         "validation_doc_id": "validation_documents", "validation_test_id": "validation_tests",
         "validation_requirement_id": "validation_requirements", "requirement_id": "validation_requirements",
         "test_case_id": None, "evidence_id": "validation_evidence", "test_id_": None,
         "change_id": "change_controls", "review_id": "result_reviews", "result_id": "test_results",
         "run_id": "test_runs", "assignment_id": "test_assignments", "oos_id": "oos_cases",
         "quality_event_id": "quality_events", "deviation_id": "deviations", "action_id": "investigation_actions",
         "calibration_id": "instrument_calibrations", "instrument_id": "instruments", "maintenance_id": "instrument_maintenance",
         "reagent_lot_id": "reagent_lots", "standard_lot_id": "standard_lots", "transaction_id": None,
         "usage_id": "column_usage_events", "timepoint_id": "stability_timepoints", "task_id": "workflow_tasks",
         "signature_id": "electronic_signatures", "certificate_id": "certificates", "version_id": "certificate_versions",
         "notification_id": "notifications", "audit_event_id": "audit_events", "event_id": None,
         "limit_id": "specification_limits", "spec_version_id_": None, "snapshot_id": None, "alert_id": "resource_alerts",
         "observation_id": "bottleneck_observations", "policy_id": "offline_policy_rules", "evaluation_id": "ai_feedback_evaluations",
         "citation_id": "ai_retrieval_citations", "trace_id": "validation_trace_links", "link_id": "regulatory_spec_links",
         "ack_id": "custody_acknowledgements", "sync_event_id": "sync_audit_events", "item_id": None,
         "container_id": "sample_containers", "aliquot_id": "sample_aliquots", "movement_id": "sample_movements",
         "run_ref": None, "result_id_": None, "review_id_": None, "session_id_": None, "message_id_": None,
         "request_id": "test_requests", "method_id": "test_methods", "template_id": "eln_templates",
         "entry_id": "eln_entries", "author_id": "users", "course_id": "training_courses",
         "evidence_document_id": "documents", "source_id": "ai_sources", "model_id": "ai_model_registry",
         "auth_event_id": "audit_events", "signature_record_id": "electronic_signatures", "capa_id": "capa_actions"}
# Known duplicate concept: core chain_of_custody_events (MBS §10) and extension custody_events (Readiness §5.1), see C-11.
# identity_provider_id is an external identifier, stored as text
TEXT_TOKENS = {"identity_provider_id", "source_version_id", "skill_id", "control_lot_id", "protocol_id", "condition_id",
               "test_case_id", "record_id", "entity_id", "resource_id", "scope_id", "scope_type"}

# ---------- 3. helpers ----------
def snake(s):
    s = re.sub(r"\(.*?\)", "", s).strip()
    s = s.replace("-", "_").replace("&", "and")
    s = re.sub(r"[^A-Za-z0-9_/ ]+", "", s)
    s = s.strip().replace(" ", "_").lower()
    return re.sub(r"_+", "_", s).strip("_")

def expand(token):
    token = token.strip()
    if not token:
        return []
    if token in PROSE:
        return [c.strip() for c in PROSE[token].split(",")]
    if "/" in token:
        parts = [p.strip() for p in token.split("/") if p.strip()]
        out = []
        for i, p in enumerate(parts):
            if i > 0 and "_" not in p and "_" in parts[0] and len(parts[0].split("_")) == 2:
                p = parts[0].rsplit("_", 1)[0] + "_" + p
            out.append(snake(p))
        return [o for o in out if o]
    t = snake(token)
    return [t] if t else []

def tokens(fields):
    fields = re.sub(r"\b(PK|FK|UNIQUE|unique|nullable)\b", "", fields, flags=re.I)
    parts = re.split(r"[،,;]", fields)
    out = []
    for p in parts:
        p = p.strip()
        if p in PROSE:
            out += [c.strip() for c in PROSE[p].split(",")]
        else:
            out += expand(p)
    seen = []
    for t in out:
        if t and t not in seen and t not in ("id", "pk"):
            seen.append(t)
    return seen

def singular_candidates(t):
    c = {t}
    if t.endswith("ies"): c.add(t[:-3] + "y")
    if t.endswith("es"): c.add(t[:-2])
    if t.endswith("s"): c.add(t[:-1])
    return c

def ctype(col):
    if col in TEXT_TOKENS:
        return "text"
    if col.endswith("_at") or col.endswith("_utc") or col in ("occurred_at", "time", "due_at", "opened_at", "expiry_at"):
        return "timestamptz"
    if col.endswith("_date") or col in ("effective_from", "effective_to", "valid_from", "valid_to", "valid_until", "target_date", "actual_date"):
        return "date"
    if col in ("version_no", "run_no", "step_no", "retry_count", "usage_count", "queue_age", "queue_size", "available_minutes",
               "assigned_minutes", "utilization_pct", "max_age", "severity_score", "item_count", "sort_order"):
        return "integer" if col not in ("utilization_pct", "queue_age") else "numeric"
    if col in ("quantity", "amount", "potency", "weight", "lower", "upper", "lower_limit", "upper_limit", "value_num", "numeric_value") or col.endswith("_qty"):
        return "numeric"
    if col in ("active", "enabled", "wipe_on_logout", "current", "is_default"):
        return "boolean"
    if col in ("sop_document_id",):
        return "uuid"
    if col.endswith("_id") or col == "id":
        return "uuid"
    if col in ("content_hash", "checksum", "before_hash", "after_hash", "device_fingerprint"):
        return "text"
    return "text"

UNIQ_BY_TABLE = {}
def make_entity(name, fields_raw, purpose, source, has_pk=True):
    UNIQ_BY_TABLE[name] = set(re.findall(r"([a-z_]+)\s+UNIQUE", fields_raw))
    cols = tokens(fields_raw)
    # the first listed field is the entity's own primary key ONLY when the source marks it (PK) or the row
    # is an extension row (all extension rows list their key first). Grouped and approved rows list a foreign key first.
    if has_pk and cols and cols[0].endswith("_id"):
        cols = cols[1:]
    # avoid clashes with the standard columns added to every table
    cols = ["version_label" if c == "version" else c for c in cols]
    cols = [c for c in cols if c not in ("created_at", "created_by", "updated_at", "updated_by", "version")]
    table_fields = {}
    for c in cols:
        table_fields[c] = ctype(c)
    return {"name": name, "cols": cols, "purpose": purpose, "source": source, "types": table_fields}

# ---------- 4. build entity list ----------
ENTITIES = []
for raw, purpose, fields in core:
    names = [n.strip() for n in raw.split(" / ")]
    if len(names) > 1:
        for n in names:
            if n in GROUP_OVERRIDE:
                ENTITIES.append(make_entity(n, GROUP_OVERRIDE[n], purpose, "MBS §10 (grouped row)", has_pk=False))
            else:
                ENTITIES.append(make_entity(n, fields, purpose, "MBS §10 (grouped row)", has_pk=("PK" in fields)))
    else:
        name = names[0]
        if name in GROUP_OVERRIDE:
            ENTITIES.append(make_entity(name, GROUP_OVERRIDE[name], purpose, "MBS §10", has_pk=False))
        else:
            ENTITIES.append(make_entity(name, fields, purpose, "MBS §10", has_pk=("PK" in fields)))

for raw, fields, notes, sect in ext:
    ENTITIES.append(make_entity(raw.strip(), fields, notes, "Readiness " + sect, has_pk=True))

# approved C-06 / C-07 entities (DEC-29)
APPROVED = [
    ("training_courses", "code, title, description, active", "Training course (C-06)", "DEC-29"),
    ("training_records", "user_id, course_id, completed_at, expires_at, status, evidence_document_id", "Training record (C-06, FR-014)", "DEC-29"),
    ("method_authorizations", "user_id, method_version_id, valid_from, valid_to, status, granted_by", "Analyst authorization for a method version (C-06, BR-01)", "DEC-29"),
    ("eln_templates", "code, title, version_no, status", "ELN template (C-07, FR-040)", "DEC-29"),
    ("eln_entries", "template_id, sample_id, author_id, status, signed_at", "ELN entry (C-07)", "DEC-29"),
    ("eln_entry_steps", "entry_id, step_no, content, recorded_at", "ELN entry step (C-07)", "DEC-29"),
]
for n, f, p, s in APPROVED:
    ENTITIES.append(make_entity(n, f, p, s, has_pk=(n in ("training_courses", "eln_templates"))))

# dedupe by name (keep first)
seen = set(); E = []
for e in ENTITIES:
    if e["name"] in seen: continue
    seen.add(e["name"]); E.append(e)
ENTITIES = E
TABLES = {e["name"] for e in ENTITIES}

def fk_target(col, owner=None):
    if col == "event_id" and owner == "custody_acknowledgements":
        return "custody_events"
    if col in ALIAS:
        return ALIAS[col]
    if col in USER_TOKENS:
        return "users"
    if col in DOC_TOKENS:
        return "documents"
    for t in TABLES:
        if col.endswith("_id") and col[:-3] in singular_candidates(t):
            return t
    return None

# ---------- 5. emit SQL ----------
def q(x): return '"' + x + '"'

def emit_tables():
    out = ["-- 0001 core and extension schema. Generated by tools/gen_schema.py. Do not edit by hand.",
           "-- Demo: synthetic data only (DEC-07). Free plan (DEC-19).", "create extension if not exists pgcrypto;", ""]
    fks = []
    unresolved = []
    for e in ENTITIES:
        cols = []
        t = e["name"]
        has_user_pk = False
        cols.append(f'  "id" uuid primary key default gen_random_uuid()')
        for c in e["cols"]:
            if c == "id": continue
            ty = ctype(c)
            extra = ""
            if c in UNIQ_BY_TABLE.get(t, set()) or (c == "code" and t in UNIQUE_CODE_TABLES):
                extra += " unique"
            if c == "active" or c == "enabled":
                extra += " not null default true"
            cols.append(f"  {q(c)} {ty}{extra}")
            if ty == "uuid" and c != "id":
                tgt = fk_target(c, t)
                if tgt:
                    fks.append(f'alter table {q(t)} add constraint {q(t+"_"+c+"_fkey")} foreign key ({q(c)}) references {q(tgt)}("id") on delete restrict;')
                else:
                    unresolved.append(f"{t}.{c}")
        cols.append('  "created_at" timestamptz not null default now()')
        cols.append('  "created_by" uuid')
        cols.append('  "updated_at" timestamptz not null default now()')
        cols.append('  "updated_by" uuid')
        cols.append('  "version" integer not null default 1')
        out.append(f"-- {e['source']}: {e['purpose']}".replace("\n", " "))
        out.append(f"create table if not exists {q(t)} (\n" + ",\n".join(cols) + "\n);")
        out.append("")
    out.append("-- foreign keys (added after all tables exist)")
    out += fks
    out.append("")
    return out, unresolved, fks

if __name__ == "__main__":
    sql, unresolved, fks = emit_tables()
    print("entities", len(ENTITIES), "fks", len(fks), "unresolved uuid cols", len(unresolved))
    print("unresolved:", sorted(set(unresolved)))
    (ROOT / "supabase/migrations/0001_core_and_extension_schema.sql").write_text("\n".join(sql), encoding="utf-8")
    print("written")
