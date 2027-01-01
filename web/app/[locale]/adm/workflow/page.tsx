import { AdmScreen } from "@/components/w5/AdmScreen";

export default function Page() {
  return (
    <AdmScreen
      route="/adm/workflow"
      id="PG-ADM-WORKFLOW"
      reads={[{ key: "wf", ar: "تعريفات مسارات العمل", en: "Workflow definitions", path: "/api/v1/wf5/workflows" }]}
      notes={[{ ar: "عرض للقراءة فقط. إنشاء إصدار مسار عمل غير متاح بعد (GAP-5C2-WORKFLOW-WRITE).", en: "Read only. Creating a workflow version is not available yet (GAP-5C2-WORKFLOW-WRITE)." }]}
    />
  );
}
