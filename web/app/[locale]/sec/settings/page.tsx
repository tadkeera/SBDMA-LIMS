import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/sec/settings"
    id="PG-SEC-SETTINGS"
    reads={[
    { key: "settings", ar: "إعدادات الأمان", en: "Security settings", path: "/api/v1/wf5/settings" },
    ]}
    notes={[{ ar: "عرض للقراءة فقط. لا يوجد جدول security_settings منفصل (DEC-94 §2e): الإعدادات في system_settings.", en: "Read only. There is no separate security_settings table (DEC-94 §2e): settings live in system_settings." }]}>
    </AdmScreen>
  );
}
