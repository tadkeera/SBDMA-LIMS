import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/flags"
    id="PG-ADM-FLAGS"
    reads={[
    { key: "flags", ar: "مفاتيح الميزات", en: "Feature flags", path: "/api/v1/wf5/feature-flags" },
    ]}>
    {(ctx) => (
      <>
      {ctx.canWrite ? <AdmForm spec={{
        id: "f-flag", lang: ctx.lang,
        heading: ctx.lang === "ar" ? "تفعيل أو تعطيل مفتاح" : "Enable or disable a flag",
        submit: ctx.lang === "ar" ? "تنفيذ" : "Apply",
        endpoint: "/api/v1/wf5/feature-flags",
        fields: [
          { name: "flag_key", label: ctx.lang === "ar" ? "المفتاح" : "Flag key", kind: "text" },
          { name: "enabled", label: ctx.lang === "ar" ? "الحالة" : "State", kind: "select", bool: true, options: [{ value: "true", label: ctx.lang === "ar" ? "مفعّل" : "Enabled" }, { value: "false", label: ctx.lang === "ar" ? "معطّل" : "Disabled" }] },
          { name: "reason", label: ctx.lang === "ar" ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" },
        ],
      }} /> : null}
      </>
    )}
    </AdmScreen>
  );
}
