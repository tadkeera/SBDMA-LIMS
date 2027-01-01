import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/users"
    id="PG-ADM-USERS"
    reads={[
    { key: "users", ar: "المستخدمون", en: "Users", path: "/api/v1/wf5/users" },
    ]}
    notes={[{ ar: "عرض للقراءة فقط. إنشاء الحسابات وتعديلها مؤجّل لما قبل الإنتاج (GAP-W5-USER-WRITES).", en: "Read only. Creating and editing accounts is deferred to before production (GAP-W5-USER-WRITES)." }]}>
    </AdmScreen>
  );
}
