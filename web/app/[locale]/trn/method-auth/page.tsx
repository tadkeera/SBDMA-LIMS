import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TRN-METHOD-AUTH (M13). Request: POST /api/v1/method-authorizations (TRAINING_COORDINATOR). Decision: POST .../decision by a different person (four eyes, QA_OFFICER or DEPT_MANAGER).
// The database refuses self-approval. ANALYST sees own authorizations only.
export default async function MethodAuthPage({ searchParams }: { searchParams: Promise<{ decide?: string }> }) {
  const g = await guard("/trn/method-auth");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const canRequest = !!user?.roles.includes("TRAINING_COORDINATOR");
  const canDecide = !!user?.roles.some((r) => ["QA_OFFICER", "DEPT_MANAGER"].includes(r));
  const [a, mv] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/method-authorizations"), apiGet<Record<string, unknown>[]>("/api/v1/method-versions")]);
  const label = new Map(rowsOf(mv).map((m) => [String(m.id), String(m.version_label)]));
  const rows = rowsOf(a);
  const deciding = canDecide && sp.decide ? rows.find((x) => String(x.id) === sp.decide) : undefined;
  return (
    <Frame g={g}>
      {!a.ok ? <ErrorState text={T(lang, `تعذر تحميل التخويلات (${a.code}).`, `Could not load authorizations (${a.code}).`)} /> : (
        <Table head={[T(lang, "المحلل", "Analyst"), T(lang, "الطريقة", "Method"), T(lang, "من", "From"), T(lang, "إلى", "To"), T(lang, "الحالة", "Status"), ...(canDecide ? [T(lang, "إجراء", "Action")] : [])]}
          rows={rows.map((x) => [String(x.user_id).slice(0, 8), label.get(String(x.method_version_id)) ?? "—", fmtDate(String(x.valid_from), lang), fmtDate(x.valid_to as string | null, lang),
            <Badge key="s" tone={x.status === "Active" ? "ok" : x.status === "Pending" ? "warn" : "bad"}>{String(x.status)}</Badge>,
            ...(canDecide && x.status === "Pending" ? [<Link key="d" href={`/${lang}/trn/method-auth?decide=${String(x.id)}`}>{T(lang, "قرار", "Decide")}</Link>] : canDecide ? ["—"] : [])])}
          empty={T(lang, "لا توجد تخويلات طرق.", "No method authorizations.")} />
      )}
      {deciding && (
        <Section title={T(lang, "قرار على التخويل (شخص ثانٍ)", "Decision on the authorization (second person)")}>
          <ApiForm lang={lang} endpoint={`/api/v1/method-authorizations/${String(deciding.id)}/decision`} submitLabel={T(lang, "تسجيل القرار", "Record decision")}
            fields={[
              { name: "decision", label: T(lang, "القرار", "Decision"), type: "select", required: true, options: [{ value: "APPROVE", label: T(lang, "اعتماد", "Approve") }, { value: "REJECT", label: T(lang, "رفض", "Reject") }] },
              { name: "reason", label: T(lang, "السبب (اختياري)", "Reason (optional)"), type: "text" },
            ]} />
        </Section>
      )}
      {canRequest && (
        <Section title={T(lang, "طلب تخويل طريقة", "Request a method authorization")}>
          <ApiForm lang={lang} endpoint="/api/v1/method-authorizations" submitLabel={T(lang, "إرسال الطلب", "Submit request")}
            fields={[
              { name: "user_id", label: T(lang, "معرّف المحلل (UUID)", "Analyst user ID (UUID)"), type: "text", required: true, dir: "ltr", hint: T(lang, "قائمة المستخدمين غير متاحة بعد (GAP-2C3-USER-PICKER)", "User list not available yet (GAP-2C3-USER-PICKER)") },
              { name: "method_version_id", label: T(lang, "إصدار الطريقة", "Method version"), type: "select", required: true, options: rowsOf(mv).map((m) => ({ value: String(m.id), label: `${m.version_label} · ${m.approval_status}` })) },
              { name: "valid_from", label: T(lang, "صالح من", "Valid from"), type: "date", required: true },
              { name: "valid_to", label: T(lang, "صالح حتى (اختياري)", "Valid to (optional)"), type: "date" },
            ]} />
        </Section>
      )}
    </Frame>
  );
}
