// PG-REV-INBOX (M11, 4C-1, DEC-87). Review queue across the review stages (wf_list_review_queue, migration 0043).
// Request for technical review is offered to DEPT_MANAGER and TECH_REVIEWER only (see DEC-87 scope note).
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type QueueRow, stageLabel } from "@/lib/w4/review";

const CAN_REQUEST = ["DEPT_MANAGER", "TECH_REVIEWER"];

export default async function Page() {
  const g = await guard("/rev/inbox");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canRequest = hasRole(user, ...CAN_REQUEST);
  const q = await apiGet<QueueRow[]>("/api/v1/wf4/review/queue");
  const stageHref: Record<string, string> = { TECH: "/rev/tech", QA: "/qlt/qa-review", APPROVAL: "/rev/approval" };
  return (
    <Frame g={g}>
      <h1>{T(lang, "صندوق المراجعة", "Review inbox")}</h1>
      {!q.ok ? <ErrorState text={T(lang, `تعذر تحميل صندوق المراجعة. (${q.code})`, `Could not load the review inbox. (${q.code})`)} /> : (
        <Table
          head={[T(lang, "رقم العينة", "Sample no."), T(lang, "الحالة", "Sample status"), T(lang, "المرحلة", "Stage"), T(lang, "OOS مفتوح", "Open OOS"), T(lang, "الإجراء", "Action")]}
          rows={q.data.map((r) => [
            r.sample_no,
            r.sample_status,
            stageLabel(lang, r.stage),
            r.open_oos ? <Badge tone="bad" key="o">{T(lang, "نعم", "Yes")}</Badge> : <Badge key="o">{T(lang, "لا", "No")}</Badge>,
            r.stage === "REQUEST" ? (
              canRequest ? (
                <ApiForm key={r.sample_id} lang={lang} endpoint={`/api/v1/wf4/samples/${r.sample_id}/technical-review`} fields={[]}
                  submitLabel={T(lang, "طلب المراجعة الفنية", "Request technical review")} refreshOnSuccess />
              ) : <span className="muted">{T(lang, "للمدير أو المراجع الفني فقط", "Department manager or technical reviewer only")}</span>
            ) : (
              <Link key={r.sample_id} href={`/${lang}${stageHref[r.stage]}?sample=${r.sample_id}`}>{T(lang, "فتح", "Open")}</Link>
            ),
          ])}
          empty={T(lang, "لا توجد عينات في مراحل المراجعة.", "No samples are in a review stage.")} />
      )}
      <p role="note" className="card">{T(lang, "الاعتماد يتم بعد مراجعة فنية ثم ضمان جودة ثم اعتماد نهائي، وكل قرار موقَّع بإعادة إدخال كلمة المرور. الرفض أو الإعادة يعيدان العينة إلى الاختبار.",
        "Approval goes technical review, then QA review, then final approval. Each decision is signed with a password re-entry. Returns and rejections send the sample back to testing.")}</p>
    </Frame>
  );
}
