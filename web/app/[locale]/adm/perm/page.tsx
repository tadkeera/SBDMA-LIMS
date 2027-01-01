import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/perm"
    id="PG-ADM-PERM"
    reads={[
    { key: "matrix", ar: "سجل الصلاحيات الذرية (مرجعي)", en: "Atomic permissions (reference)", path: "/api/v1/wf5/role-matrix" },
    ]}
    notes={[{ ar: "عرض مرجعي للقراءة فقط (DEC-94).", en: "Reference view, read only (DEC-94)." }]}>
    </AdmScreen>
  );
}
