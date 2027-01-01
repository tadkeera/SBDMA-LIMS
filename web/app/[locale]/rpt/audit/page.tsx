import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/rpt/audit"
    id="PG-RPT-AUDIT"
    report
    source="wf_list_audit_events (wf5 audit, DEC-94 §2.2)"
    reads={[
    { key: "audit", ar: "سجل التدقيق", en: "Audit events", path: "/api/v1/wf5/audit" },
    ]}
    notes={[{ ar: "ملف CSV مؤقت (DEC-36) بترويسة STD-21. كل تنزيل يُسجَّل في طلبات التصدير.", en: "The CSV is provisional (DEC-36) with the STD-21 header. Each download is logged as an export request." }]}>
    {(ctx) => (
      <AdmForm spec={{ id: "f-export", lang: ctx.lang, heading: ctx.lang === "ar" ? "تصدير سجل التدقيق (CSV)" : "Export audit trail (CSV)", submit: ctx.lang === "ar" ? "تنزيل CSV" : "Download CSV", endpoint: "/api/v1/wf5/audit/export", download: "audit-events-PROVISIONAL.csv", fields: [{ name: "reason", label: ctx.lang === "ar" ? "سبب التصدير (5 أحرف على الأقل)" : "Reason for export (at least 5 characters)", kind: "reason" }] }} />
    )}
    </AdmScreen>
  );
}
