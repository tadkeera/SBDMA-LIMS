import type { ReactNode } from "react";
import { guard, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel, { type PanelField } from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import type { Lang } from "@/lib/i18n";

// Station 6C-3 (DEC-108): shared server view for the 13 M21 validation screens (PG-VAL-*).
// Reads come from /api/v1/wf6/validation/* (server-side, with the caller's session). Writes are client ActionPanels that
// POST to the same namespace. The browser never calls /rest/v1. Role gates are the approved CSV "Roles allowed" (page gate in
// lib/w1/pages.ts); write panels are shown only to the roles that the database guard accepts (owner file 40, DEC-105).
// Screens are online-only: there is no IndexedDB path for M21 (DEC-107 offline gate).

type Row = Record<string, unknown>;
export type L = { ar: string; en: string };

export type ValCol = { key: string; label: L; ltr?: boolean; view?: (row: Row, lang: Lang) => ReactNode };
export type ValList = {
  title: L;
  endpoint: string;
  cols: ValCol[];
  empty: L;
  summary?: (rows: Row[], lang: Lang) => ReactNode;
};
export type ValField = {
  name: string;
  label: L;
  type?: PanelField["type"];
  required?: boolean;
  dir?: "ltr" | "rtl";
  options?: { value: string; label: L }[];
  placeholder?: string;
};
export type ValWrite = {
  title: L;
  endpoint: string;
  roles: string[];
  submit: L;
  fields?: ValField[];
  pathParam?: { label: L; placeholder?: string };
  hidden?: Record<string, unknown>;
  note?: L;
};
export type ValScreenConfig = {
  route: string;
  lists: ValList[];
  writes?: ValWrite[];
  gaps?: { id: string; ar: string; en: string }[];
};

// Write roles, from the live database guards (wf6_val_* prosrc, owner file 40 and 0056/0059).
export const R = {
  projectSave: ["QA_OFFICER", "SUPER_ADMIN"],
  docSave: ["DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "SUPER_ADMIN"],
  // Non-VSR documents (URS, FS, DS): the database guard of wf6_val_document_approve (6D-FIX, GAP-6C3-15). Self-approval is refused.
  docApprove: ["QA_OFFICER", "AUTH_APPROVER", "LAB_DIRECTOR"],
  reqSave: ["DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "SUPER_ADMIN"],
  riskSave: ["DEPT_MANAGER", "QA_OFFICER", "SUPER_ADMIN"],
  riskApprove: ["QA_OFFICER"],
  traceAdd: ["QA_OFFICER", "SUPER_ADMIN"],
  testSave: ["ANALYST", "TECH_REVIEWER", "AUTH_APPROVER", "DEPT_MANAGER", "QA_OFFICER", "SUPER_ADMIN"],
  testApprove: ["AUTH_APPROVER", "QA_OFFICER"],
  evidence: ["ANALYST", "TECH_REVIEWER", "AUTH_APPROVER", "DEPT_MANAGER", "LAB_DIRECTOR", "QA_OFFICER", "SUPER_ADMIN"],
  deviationRecord: ["ANALYST", "TECH_REVIEWER", "AUTH_APPROVER", "DEPT_MANAGER", "QA_OFFICER", "SUPER_ADMIN"],
  deviationDispo: ["QA_OFFICER"],
  changeSubmit: ["SUPER_ADMIN", "DEPT_MANAGER", "QA_OFFICER"],
  changeDecide: ["AUTH_APPROVER", "QA_OFFICER"],
};

export const API = "/api/v1/wf6/validation";

export const txt = (r: Row, k: string) => {
  const v = r[k];
  return v === null || v === undefined || v === "" ? "—" : String(v);
};

/** Shared column helpers. */
export const ID_COL: ValCol = { key: "id", label: { ar: "المعرّف", en: "ID" }, ltr: true };
export const TS_COL = (key: string, label: L): ValCol => ({ key, label, ltr: true });

// Test-row columns used by PG-VAL-PROTOCOLS, IQ, OQ, PQ.
export const TEST_COLS: ValCol[] = [
  { key: "protocol_id", label: { ar: "مرجع البروتوكول", en: "Protocol ref" }, ltr: true },
  { key: "test_case_id", label: { ar: "حالة الاختبار", en: "Test case" }, ltr: true },
  { key: "expected_result", label: { ar: "النتيجة المتوقعة", en: "Expected" } },
  { key: "actual_result", label: { ar: "النتيجة الفعلية", en: "Actual" } },
  { key: "status", label: { ar: "الحالة", en: "Status" }, ltr: true },
  { key: "executed_by", label: { ar: "المُنفّذ", en: "Executed by" }, ltr: true },
  { key: "approved_by", label: { ar: "المُعتمِد", en: "Approved by" }, ltr: true },
  { key: "approved_at", label: { ar: "تاريخ الاعتماد", en: "Approved at" }, ltr: true },
  ID_COL,
];

// Document-row columns used by PG-VAL-URS, FS, DS.
export const DOC_COLS: ValCol[] = [
  { key: "version_label", label: { ar: "النسخة", en: "Version" }, ltr: true },
  { key: "status", label: { ar: "الحالة", en: "Status" }, ltr: true },
  { key: "approved_by", label: { ar: "المُعتمِد", en: "Approved by" }, ltr: true },
  { key: "approved_at", label: { ar: "تاريخ الاعتماد", en: "Approved at" }, ltr: true },
  { key: "project_id", label: { ar: "المشروع", en: "Project" }, ltr: true },
  ID_COL,
];

export const TEST_FIELDS = (phase?: "IQ" | "OQ" | "PQ"): ValField[] => [
  ...(phase ? [] : [{ name: "phase", label: { ar: "المرحلة", en: "Phase" }, type: "select" as const, required: true, options: [
    { value: "IQ", label: { ar: "IQ", en: "IQ" } }, { value: "OQ", label: { ar: "OQ", en: "OQ" } }, { value: "PQ", label: { ar: "PQ", en: "PQ" } },
  ] }]),
  { name: "protocol_ref", label: { ar: "مرجع البروتوكول (مثل SBDMA-LIMS-01؛ تُضاف المرحلة تلقائياً)", en: "Protocol ref (e.g. SBDMA-LIMS-01; the phase is added automatically)" }, required: true, dir: "ltr" },
  { name: "test_case_id", label: { ar: "معرّف حالة الاختبار", en: "Test case ID" }, required: true, dir: "ltr" },
  { name: "expected", label: { ar: "النتيجة المتوقعة", en: "Expected result" }, required: true },
  { name: "actual", label: { ar: "النتيجة الفعلية (عند التنفيذ)", en: "Actual result (when executed)" } },
  { name: "status", label: { ar: "الحالة", en: "Status" }, type: "select", required: true, options: [
    { value: "Planned", label: { ar: "مخطط", en: "Planned" } }, { value: "Pass", label: { ar: "ناجح", en: "Pass" } }, { value: "Fail", label: { ar: "فاشل", en: "Fail" } },
  ] },
];

export const CLASS_OPTS = ["LOW", "MEDIUM", "HIGH"].map((v) => ({ value: v, label: { ar: v, en: v } }));
export const TEST_LEVEL_OPTS = ["IQ", "OQ", "PQ", "IQ_OQ", "OQ_PQ", "IQ_OQ_PQ"].map((v) => ({ value: v, label: { ar: v, en: v } }));
export const SEVERITY_OPTS = ["Minor", "Major", "Critical"].map((v) => ({ value: v, label: { ar: v, en: v } }));
export const PROJECT_STATUS_OPTS = ["Planned", "In_Progress", "Pending_VSR", "Validated", "Archived", "Cancelled"].map((v) => ({ value: v, label: { ar: v, en: v } }));

export const EVIDENCE_FIELDS: ValField[] = [
  { name: "test_id", label: { ar: "معرّف الاختبار (UUID)", en: "Test ID (UUID)" }, required: true, dir: "ltr" },
  { name: "file_id", label: { ar: "معرّف المستند في documents (UUID)", en: "Document ID in documents (UUID)" }, required: true, dir: "ltr" },
  { name: "checksum", label: { ar: "بصمة SHA-256 (64 خانة سداسية)", en: "SHA-256 checksum (64 hex characters)" }, required: true, dir: "ltr", placeholder: "0123…cdef" },
  { name: "captured_at", label: { ar: "تاريخ الالتقاط (ISO، اختياري)", en: "Captured at (ISO, optional)" }, dir: "ltr" },
];

export const DEVIATION_FIELDS: ValField[] = [
  { name: "project_id", label: { ar: "معرّف المشروع (UUID)", en: "Project ID (UUID)" }, required: true, dir: "ltr" },
  { name: "test_id", label: { ar: "معرّف الاختبار (اختياري)", en: "Test ID (optional)" }, dir: "ltr" },
  { name: "description", label: { ar: "وصف الانحراف", en: "Deviation description" }, required: true },
  { name: "severity", label: { ar: "الخطورة", en: "Severity" }, type: "select", required: true, options: SEVERITY_OPTS },
  { name: "capa_id", label: { ar: "معرّف CAPA (اختياري)", en: "CAPA ID (optional)" }, dir: "ltr" },
];

export const DEVIATION_COLS: ValCol[] = [
  { key: "description", label: { ar: "الوصف", en: "Description" } },
  { key: "severity", label: { ar: "الخطورة", en: "Severity" }, ltr: true },
  { key: "disposition", label: { ar: "المعالجة", en: "Disposition" } },
  { key: "test_id", label: { ar: "الاختبار", en: "Test" }, ltr: true },
  ID_COL,
];

const cell = (v: unknown, ltr: boolean | undefined, lang: Lang): ReactNode => {
  if (v === null || v === undefined || v === "") return "—";
  if (typeof v === "boolean") return v ? (lang === "ar" ? "نعم" : "Yes") : (lang === "ar" ? "لا" : "No");
  if (typeof v === "object") return "—";
  return ltr ? <code dir="ltr">{String(v)}</code> : String(v);
};

export default async function ValScreen({ config }: { config: ValScreenConfig }) {
  const g = await guard(config.route);
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const L2 = (l: L) => (lang === "ar" ? l.ar : l.en);
  const T2 = (ar: string, en: string) => (lang === "ar" ? ar : en);
  const reads = await Promise.all(config.lists.map((l) => apiGet<Row[]>(l.endpoint)));
  const writes = (config.writes ?? []).filter((w) => hasRole(user, ...w.roles));

  return (
    <Frame g={g}>
      <p className="small muted" data-testid="online-only">
        {T2("أونلاين فقط: لا تُحفظ هذه الشاشة دون اتصال (DEC-107 / M21).", "Online only: this screen is not saved offline (DEC-107 / M21).")}
      </p>
      {config.lists.map((l, i) => {
        const r = reads[i];
        return (
          <Section key={`l${i}`} title={L2(l.title)}>
            {!r.ok ? (
              <ErrorState text={T2(`تعذر تحميل البيانات (${r.code}).`, `Could not load the data (${r.code}).`)} />
            ) : (
              <>
                {l.summary && l.summary(rowsOf(r), lang)}
                <Table
                  head={l.cols.map((c) => L2(c.label))}
                  rows={rowsOf(r).map((row) => l.cols.map((c) => (c.view ? c.view(row, lang) : cell(row[c.key], c.ltr, lang))))}
                  empty={L2(l.empty)}
                />
              </>
            )}
          </Section>
        );
      })}
      {writes.length > 0 && (
        <Section title={T2("إدخال وإجراءات", "Entries and actions")}>
          {writes.map((w, i) => (
            <ActionPanel
              key={`w${i}`}
              lang={lang}
              title={L2(w.title)}
              endpoint={w.endpoint}
              submitLabel={L2(w.submit)}
              note={w.note ? L2(w.note) : undefined}
              hidden={w.hidden}
              pathParam={w.pathParam ? { label: L2(w.pathParam.label), placeholder: w.pathParam.placeholder } : undefined}
              fields={(w.fields ?? []).map((f) => ({
                name: f.name,
                label: L2(f.label),
                type: f.type,
                required: f.required,
                dir: f.dir,
                placeholder: f.placeholder,
                options: f.options?.map((o) => ({ value: o.value, label: L2(o.label) })),
              }))}
            />
          ))}
        </Section>
      )}
      {(config.gaps ?? []).map((gp) => (
        <Gap key={gp.id} lang={lang} id={gp.id} ar={gp.ar} en={gp.en} />
      ))}
    </Frame>
  );
}
