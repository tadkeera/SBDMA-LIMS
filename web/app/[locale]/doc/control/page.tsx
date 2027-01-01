import { AdmScreen } from "@/components/w5/AdmScreen";
import DocWorkspace from "@/components/w5/DocWorkspace";

export default function Page() {
  return (
    <AdmScreen
      route="/doc/control"
      id="PG-DOC-CONTROL"
      reads={[{ key: "docs", ar: "الوثائق", en: "Documents", path: "/api/v1/wf5/documents" }]}
      notes={[{ ar: "إنشاء إصدار جديد لوثيقة موجودة (QA_OFFICER). إنشاء وثيقة جديدة غير متاح في هذه المحطة.", en: "Create a new version of an existing document (QA_OFFICER). Creating a new controlled document is not available in this station." }]}
      writeRoles={["QA_OFFICER"]}
    >
      {(ctx) => <DocWorkspace lang={ctx.lang} mode="control" docs={ctx.rows.docs ?? []} roles={ctx.roles} />}
    </AdmScreen>
  );
}
