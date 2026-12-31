/**
 * B2 module screens (read-only lists). Each entry is a SELECT on one table.
 * Gate: `perm` (permission code) or `role` (role code), same rule as nav.ts.
 * RLS is the data-level control (migrations 0007 and 0009). Counts and lists show only rows the caller may read.
 */
export type ModuleCol = { key: string; ar: string; en: string };
export type ModuleDef = {
  key: string;
  table: string;
  /** When set, rows come from this RPC instead of a table read (DEC-85: no direct read of certificates, DEC-67). */
  rpc?: string;
  select: string;
  orderBy: string;
  perm: string | null;
  role: string | null;
  /** Any of these roles may see the screen (DEC-88 §1). Matches the database list in wf_list_coa_certificates. */
  roles?: string[];
  ar: string;
  en: string;
  columns: ModuleCol[];
};

export const MODULES: ModuleDef[] = [
  {
    key: "audit", table: "audit_events", orderBy: "occurred_at", perm: null, role: "SUPER_ADMIN",
    select: "occurred_at, actor, action, entity, reason",
    ar: "سجل التدقيق", en: "Audit trail",
    columns: [
      { key: "occurred_at", ar: "الوقت", en: "Time" },
      { key: "actor", ar: "المنفذ", en: "Actor" },
      { key: "action", ar: "الإجراء", en: "Action" },
      { key: "entity", ar: "الكيان", en: "Entity" },
      { key: "reason", ar: "السبب", en: "Reason" },
    ],
  },
  {
    key: "notifications", table: "notifications", orderBy: "created_at", perm: null, role: null,
    select: "type, status, payload_ref, created_at",
    ar: "الإشعارات", en: "Notifications",
    columns: [
      { key: "created_at", ar: "التاريخ", en: "Created" },
      { key: "type", ar: "النوع", en: "Type" },
      { key: "status", ar: "الحالة", en: "Status" },
      { key: "payload_ref", ar: "المرجع", en: "Reference" },
    ],
  },
  {
    key: "documents", table: "documents", orderBy: "created_at", perm: "view", role: null,
    select: "title, type, version_label, status, created_at",
    ar: "المستندات", en: "Documents",
    columns: [
      { key: "title", ar: "العنوان", en: "Title" },
      { key: "type", ar: "النوع", en: "Type" },
      { key: "version_label", ar: "الإصدار", en: "Version" },
      { key: "status", ar: "الحالة", en: "Status" },
    ],
  },
  {
    key: "workflows", table: "workflow_instances", orderBy: "created_at", perm: "view", role: null,
    select: "record_type, record_id, status, created_at",
    ar: "سير العمل", en: "Workflows",
    columns: [
      { key: "record_type", ar: "نوع السجل", en: "Record type" },
      { key: "record_id", ar: "معرّف السجل", en: "Record ID" },
      { key: "status", ar: "الحالة", en: "Status" },
      { key: "created_at", ar: "التاريخ", en: "Created" },
    ],
  },
  {
    key: "quality", table: "quality_events", orderBy: "created_at", perm: "view", role: null,
    select: "type, severity, status, created_at",
    ar: "أحداث الجودة", en: "Quality events",
    columns: [
      { key: "type", ar: "النوع", en: "Type" },
      { key: "severity", ar: "الخطورة", en: "Severity" },
      { key: "status", ar: "الحالة", en: "Status" },
      { key: "created_at", ar: "التاريخ", en: "Created" },
    ],
  },
  {
    key: "instruments", table: "instruments", orderBy: "asset_code", perm: "view", role: null,
    select: "asset_code, model, serial_no, status",
    ar: "الأجهزة", en: "Instruments",
    columns: [
      { key: "asset_code", ar: "رمز الجهاز", en: "Asset code" },
      { key: "model", ar: "الطراز", en: "Model" },
      { key: "serial_no", ar: "الرقم التسلسلي", en: "Serial no." },
      { key: "status", ar: "الحالة", en: "Status" },
    ],
  },
  {
    key: "certificates", table: "certificates", rpc: "wf_list_coa_certificates", orderBy: "created_at", perm: "view", role: null,
    roles: ["AUTH_APPROVER", "QA_OFFICER", "LAB_DIRECTOR", "DEPT_MANAGER", "AUDITOR", "RECEPTION_OFFICER"],
    select: "certificate_no, status, current_version, created_at",
    ar: "الشهادات", en: "Certificates",
    columns: [
      { key: "certificate_no", ar: "رقم الشهادة", en: "Certificate no." },
      { key: "status", ar: "الحالة", en: "Status" },
      { key: "version_count", ar: "عدد الإصدارات", en: "Versions" },
    ],
  },
];

export function moduleByKey(key: string): ModuleDef | undefined {
  return MODULES.find((m) => m.key === key);
}

/** Maps rows from an RPC (wf_list_coa_certificates returns versions as an array) to the module's columns. */
export function rowsFromRpc(rows: unknown): Record<string, unknown>[] {
  if (!Array.isArray(rows)) return [];
  return rows.map((r) => {
    const x = r as Record<string, unknown>;
    return { ...x, version_count: Array.isArray(x.versions) ? x.versions.length : 0 };
  });
}
