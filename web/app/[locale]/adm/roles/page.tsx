import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/roles"
    id="PG-ADM-ROLES"
    reads={[
    { key: "roles", ar: "الأدوار", en: "Roles", path: "/api/v1/wf5/roles" },
    ]}
    notes={[{ ar: "عرض للقراءة فقط. تعديل الأدوار يمر بـ Change Control.", en: "Read only. Role changes go through Change Control." }]}>
    </AdmScreen>
  );
}
