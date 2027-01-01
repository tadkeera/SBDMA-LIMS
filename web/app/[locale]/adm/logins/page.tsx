import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/logins"
    id="PG-ADM-LOGINS"
    reads={[
    { key: "logins", ar: "سجل الدخول", en: "Login history", path: "/api/v1/wf5/login-history" },
    ]}
    notes={[{ ar: "التقاط محاولات الدخول الفاشلة مؤجّل لما قبل الإنتاج (GAP-W5-LOGIN-FAILED-CAPTURE). إنهاء الجلسة أدناه يخص جلستك الحالية فقط.", en: "Capture of failed logins is deferred to before production (GAP-W5-LOGIN-FAILED-CAPTURE). The button below ends only your current session." }]}>
    {(ctx) => (
      <AdmForm spec={{ id: "f-end-session", lang: ctx.lang, heading: ctx.lang === "ar" ? "إنهاء جلستي الحالية" : "End my current session", submit: ctx.lang === "ar" ? "إنهاء الجلسة" : "End session", endpoint: "/api/v1/wf5/sessions/end", fields: [] }} />
    )}
    </AdmScreen>
  );
}
