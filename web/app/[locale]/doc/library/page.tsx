import { AdmScreen } from "@/components/w5/AdmScreen";
import DocWorkspace from "@/components/w5/DocWorkspace";

export default function Page() {
  return (
    <AdmScreen
      route="/doc/library"
      id="PG-DOC-LIBRARY"
      reads={[{ key: "docs", ar: "الوثائق", en: "Documents", path: "/api/v1/wf5/documents" }]}
      notes={[{ ar: "عرض للقراءة فقط. اختر وثيقة لرؤية إصداراتها.", en: "Read only. Choose a document to see its versions." }]}
    >
      {(ctx) => <DocWorkspace lang={ctx.lang} mode="library" docs={ctx.rows.docs ?? []} roles={ctx.roles} />}
    </AdmScreen>
  );
}
