import { AdmScreen } from "@/components/w5/AdmScreen";
import DocWorkspace from "@/components/w5/DocWorkspace";

export default function Page() {
  return (
    <AdmScreen
      route="/doc/review"
      id="PG-DOC-REVIEW"
      reads={[{ key: "docs", ar: "الوثائق", en: "Documents", path: "/api/v1/wf5/documents" }]}
      notes={[{ ar: "المراجعة تسجّل قراراً على إصدار (REVIEWED أو RETURNED). لا يُسجَّل اعتماد ذاتي لكاتب الإصدار في الخادم بعد (GAP-5C2-SELF-REVIEW).", en: "A review records a decision on a version (REVIEWED or RETURNED). The server does not yet block an author from reviewing their own version (GAP-5C2-SELF-REVIEW)." }]}
    >
      {(ctx) => <DocWorkspace lang={ctx.lang} mode="review" docs={ctx.rows.docs ?? []} roles={ctx.roles} />}
    </AdmScreen>
  );
}
