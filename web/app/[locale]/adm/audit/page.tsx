import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/audit"
    id="PG-ADM-AUDIT"
    reads={[
    { key: "audit", ar: "سجل التدقيق", en: "Audit events", path: "/api/v1/wf5/audit" },
    ]}
    notes={[{ ar: "سجل التدقيق غير قابل للتعديل (DEC-14). التصدير من PG-RPT-AUDIT.", en: "The audit trail is append-only (DEC-14). Export is on PG-RPT-AUDIT." }]}>
    </AdmScreen>
  );
}
