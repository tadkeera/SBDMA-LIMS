import { AdmScreen } from "@/components/w5/AdmScreen";
import DocWorkspace from "@/components/w5/DocWorkspace";

export default function Page() {
  return (
    <AdmScreen
      route="/doc/training"
      id="PG-DOC-TRAINING"
      reads={[{ key: "docs", ar: "الوثائق", en: "Documents", path: "/api/v1/wf5/documents" }]}
      notes={[{ ar: "إسناد تكليف قراءة SOP لمستخدم نشط. منسّق التدريب لا يرى هذه الشاشة لأن قاعدة البيانات لا تسمح له بقائمة الوثائق (GAP-5C2-TRAINCO-DOCLIST). قائمة تكليفات الموظف نفسه غير متاحة (GAP-5C2-MY-ASSIGNMENTS).", en: "Assign an SOP reading to an active user. The training coordinator cannot see this screen because the database does not let that role list documents (GAP-5C2-TRAINCO-DOCLIST). The employee's own assignment list is not available (GAP-5C2-MY-ASSIGNMENTS)." }]}
    >
      {(ctx) => <DocWorkspace lang={ctx.lang} mode="training" docs={ctx.rows.docs ?? []} roles={ctx.roles} />}
    </AdmScreen>
  );
}
