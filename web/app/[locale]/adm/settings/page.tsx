import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/settings"
    id="PG-ADM-SETTINGS"
    reads={[
    { key: "settings", ar: "إعدادات النظام", en: "System settings", path: "/api/v1/wf5/settings" },
    ]}
    notes={[{ ar: "عرض للقراءة فقط في 5C-1. تعديل الإعدادات يمر بـ Change Control ويُنفَّذ في محطة لاحقة.", en: "Read only in 5C-1. Changes go through Change Control and are delivered in a later station." }]}>
    </AdmScreen>
  );
}
