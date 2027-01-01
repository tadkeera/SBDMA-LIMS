import { AdmScreen } from "@/components/w5/AdmScreen";
import AdmForm from "@/components/w5/AdmForm";

export default function Page() {
  return (
    <AdmScreen
    route="/adm/backup"
    id="PG-ADM-BACKUP"
    reads={[
    { key: "runs", ar: "تشغيلات النسخ (منطقية)", en: "Backup runs (logical)", path: "/api/v1/wf5/backup/runs" },
    { key: "tests", ar: "اختبارات الاستعادة", en: "Restore tests", path: "/api/v1/wf5/backup/restore-tests" },
    ]}
    notes={[{ ar: "النسخ التلقائي غير متاح على الخطة المجانية (C-17). RPO وRTO أهداف غير مُدّعاة (DEC-61).", en: "Automated backups are not available on the free plan (C-17). RPO and RTO are targets and are not claimed (DEC-61)." }]}>
    {(ctx) => (
      <>
      {ctx.canWrite ? <AdmForm spec={{ id: "f-backup", lang: ctx.lang, heading: ctx.lang === "ar" ? "تشغيل نسخة منطقية" : "Run a logical snapshot", submit: ctx.lang === "ar" ? "تشغيل" : "Run", endpoint: "/api/v1/wf5/backup/runs", fields: [{ name: "reason", label: ctx.lang === "ar" ? "السبب (5 أحرف على الأقل)" : "Reason (at least 5 characters)", kind: "reason" }] }} /> : null}
      </>
    )}
    </AdmScreen>
  );
}
