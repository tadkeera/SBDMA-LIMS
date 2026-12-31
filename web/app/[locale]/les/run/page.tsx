import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, short, dashOr, UUID_RE, type Run } from "@/lib/w1/les";

// PG-LES-RUN (M10, Station 3C-3). AT-03/04/05 (start checks, refused by the DB), AT-08 (retest request sends {}).
export default async function RunPage({ searchParams }: { searchParams: Promise<{ assignment?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/run");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const asg = sp.assignment ?? "";
  if (!UUID_RE.test(asg)) {
    return <Frame g={g}><Empty text={T(lang, "اختر مهمة من «مهامي اليومية» أولاً.", "Choose a task from My tasks first.")} /></Frame>;
  }
  const canStart = hasRole(user, "ANALYST");
  const canApproveRetest = hasRole(user, "DEPT_MANAGER");
  const runs = await apiGet<Run[]>(`/api/v1/wf3/runs?assignment_id=${asg}`);
  return (
    <Frame g={g}>
      <p><Link href="/les/my-work">{T(lang, "← مهامي اليومية", "← My tasks")}</Link></p>
      {!runs.ok ? <ErrorState text={LES_ERR(lang, T(lang, "التشغيلات", "the runs"), runs.code)} /> : (
        <Table
          head={[T(lang, "التشغيل", "Run"), T(lang, "الحالة", "Status"), T(lang, "بدأ", "Started"), T(lang, "إعادة اختبار", "Retest"), T(lang, "النتائج", "Results"), ""]}
          rows={runs.data.map((r) => [
            <code key="n" dir="ltr">#{r.run_no}</code>,
            dashOr(r.status),
            <span key="s" dir="ltr">{dashOr(r.start)}</span>,
            r.retest_of_run_id
              ? (r.retest_approved_at ? <Badge key="r" tone="ok">{T(lang, "معتمدة", "Approved")}</Badge> : <Badge key="r" tone="warn">{T(lang, "بانتظار الاعتماد", "Awaiting approval")}</Badge>)
              : "—",
            String(r.result_count),
            <Link key="l" href={`/les/results?run=${r.id}&assignment=${asg}`}>{T(lang, "فتح النتائج", "Open results")}</Link>,
          ])}
          empty={T(lang, "لم يبدأ أي تشغيل لهذه المهمة بعد.", "No run has started for this task yet.")} />
      )}
      {canStart && (
        <Section title={T(lang, "بدء تشغيل جديد", "Start a new run")}>
          <ApiForm lang={lang} endpoint={`/api/v1/test-assignments/${asg}/runs`} submitLabel={T(lang, "بدء التشغيل", "Start run")} refreshOnSuccess fields={[]} />
          <p>{T(lang, "البوابات (الجهاز، المعايرة، التخويل، الكفاءة) تتحقق منها قاعدة البيانات، والرفض يظهر هنا بسببه.", "The database checks the gates (instrument, calibration, authorisation, competency). A refusal shows here with its reason.")}</p>
        </Section>
      )}
      {canStart && runs.ok && runs.data.map((r) => (
        <Section key={r.id} title={T(lang, `طلب إعادة اختبار للتشغيل #${r.run_no}`, `Request a retest of run #${r.run_no}`)}>
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/runs/${r.id}/retest`} submitLabel={T(lang, "طلب إعادة الاختبار", "Request retest")} refreshOnSuccess fields={[]} />
        </Section>
      ))}
      {canApproveRetest && runs.ok && runs.data.filter((r) => r.retest_of_run_id && !r.retest_approved_at).map((r) => (
        <Section key={`a-${r.id}`} title={T(lang, `اعتماد إعادة الاختبار للتشغيل #${r.run_no}`, `Approve retest of run #${r.run_no}`)}>
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/runs/${r.id}/retest-approval`} submitLabel={T(lang, "اعتماد", "Approve")} refreshOnSuccess
            fields={[{ name: "reason", label: T(lang, "سبب الاعتماد", "Reason for approval"), type: "text", required: true }]} />
        </Section>
      ))}
      {!canStart && !canApproveRetest && <Empty text={T(lang, "عرض فقط لدورك.", "View only for your role.")} />}
    </Frame>
  );
}
