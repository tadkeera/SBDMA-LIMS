import { AdmScreen, type Row } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";


function uniq(rows: Row[] | undefined, key: string): { value: string; label: string }[] {
  const s = Array.from(new Set((rows ?? []).map((r) => String(r[key])))).sort();
  return s.map((v) => ({ value: v, label: v }));
}

export default function Page() {
  return (
    <AdmScreen
    route="/adm/rolematrix"
    id="PG-ADM-ROLEMATRIX"
    reads={[
    { key: "matrix", ar: "مصفوفة الأدوار والصلاحيات", en: "Role matrix", path: "/api/v1/wf5/role-matrix" },
    ]}>
    {(ctx) => (
      <AdmForm spec={{
        id: "f-matrix", lang: ctx.lang,
        heading: ctx.lang === "ar" ? "تعديل تعيين دور وصلاحية" : "Change one role mapping",
        submit: ctx.lang === "ar" ? "تنفيذ" : "Apply",
        endpoint: "/api/v1/wf5/role-matrix",
        note: ctx.lang === "ar" ? "الأدوار المشتقة لا تُمنح approve_sign (DEC-58). سبب التغيير يُحفظ نصاً في scope_note." : "Derived roles cannot be granted approve_sign (DEC-58). The reason is stored as the scope note.",
        fields: [
          { name: "role_code", label: ctx.lang === "ar" ? "الدور" : "Role", kind: "select", options: uniq(ctx.rows.matrix, "role_code") },
          { name: "permission_code", label: ctx.lang === "ar" ? "الصلاحية" : "Permission", kind: "select", options: uniq(ctx.rows.matrix, "permission_code") },
          { name: "grant", label: ctx.lang === "ar" ? "الإجراء" : "Action", kind: "select", bool: true, options: [{ value: "true", label: ctx.lang === "ar" ? "منح" : "Grant" }, { value: "false", label: ctx.lang === "ar" ? "سحب" : "Revoke" }] },
          { name: "reason", label: ctx.lang === "ar" ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
        ],
      }} />
    )}
    </AdmScreen>
  );
}
