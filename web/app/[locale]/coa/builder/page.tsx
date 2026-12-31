// PG-COA-BUILDER (M12, 4C-2, DEC-88). Approved samples waiting for a certificate. AUTH_APPROVER issues (AT-11); others view.
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import CoaIssue from "@/components/w4/CoaIssue";
import type { SampleRow } from "@/lib/w4/coa";

export default async function Page() {
  const g = await guard("/coa/builder");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canIssue = hasRole(user, "AUTH_APPROVER");
  const r = await apiGet<SampleRow[]>("/api/v1/samples");
  const approved = r.ok ? r.data.filter((s) => s.status === "Approved") : [];
  return (
    <Frame g={g}>
      <h1>{T(lang, "إصدار شهادة التحليل (CoA)", "CoA builder and issue")}</h1>
      <p className="muted">{T(lang, "العينات المعتمدة نهائياً وبانتظار شهادة. الإصدار يتطلب إعادة إدخال كلمة المرور.", "Finally approved samples waiting for a certificate. Issuing requires a password re-entry.")}</p>
      {!r.ok ? (
        <ErrorState text={T(lang, `تعذر تحميل العينات. (${r.code})`, `Could not load samples. (${r.code})`)} />
      ) : (
        <>
          <Table
            head={[T(lang, "رقم العينة", "Sample no."), T(lang, "الحالة", "Status")]}
            rows={approved.map((s) => [s.sample_no, s.status])}
            empty={T(lang, "لا توجد عينات معتمدة بانتظار شهادة.", "No approved samples are waiting for a certificate.")} />
          {canIssue ? (
            <section aria-label={T(lang, "إصدار", "Issue")}>
              <CoaIssue lang={lang} samples={approved} />
            </section>
          ) : (
            <p className="card muted">{T(lang, "عرض فقط. الإصدار للمفوَّض بالاعتماد (AUTH_APPROVER).", "View only. Issuing is for AUTH_APPROVER.")}</p>
          )}
        </>
      )}
    </Frame>
  );
}
