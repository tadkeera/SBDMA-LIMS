import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty, Badge } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, short, type Assignment, type Run, type TestDef } from "@/lib/w1/les";

// PG-LES-MY-WORK (M10, Station 3C-3). ANALYST sees own assignments only (BR-15, enforced by wf_list_test_assignments).
export default async function MyWorkPage() {
  const g = await guard("/les/my-work");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isAnalyst = hasRole(user, "ANALYST");
  const [asg, runs, tests] = await Promise.all([
    apiGet<Assignment[]>("/api/v1/test-assignments"),
    apiGet<Run[]>("/api/v1/wf3/runs"),
    apiGet<TestDef[]>("/api/v1/tests"),
  ]);
  const testName = (id: string) => (tests.ok ? tests.data.find((t) => t.id === id)?.name ?? short(id) : short(id));
  const runsOf = (aid: string) => (runs.ok ? runs.data.filter((r) => r.assignment_id === aid) : []);
  return (
    <Frame g={g}>
      <p>{isAnalyst
        ? T(lang, "المهام المسندة إليك فقط.", "Only the tasks assigned to you.")
        : T(lang, "المهام ضمن نطاق دورك.", "Tasks within your role's scope.")}</p>
      {!asg.ok ? <ErrorState text={LES_ERR(lang, T(lang, "المهام", "the tasks"), asg.code)} /> : (
        <Table
          head={[T(lang, "العينة", "Sample"), T(lang, "الاختبار", "Test"), T(lang, "التشغيلات", "Runs"), T(lang, "الحالة", "Status"), ""]}
          rows={asg.data.map((a) => {
            const rs = runsOf(a.id);
            return [
              <code key="s" dir="ltr">{short(a.sample_id)}</code>,
              testName(a.test_id),
              String(rs.length),
              rs.length === 0 ? <Badge key="b" tone="warn">{T(lang, "لم يبدأ", "Not started")}</Badge> : <Badge key="b" tone="ok">{T(lang, "بدأ", "Started")}</Badge>,
              <Link key="l" href={`/les/run?assignment=${a.id}`}>{T(lang, "فتح مساحة التنفيذ", "Open run workspace")}</Link>,
            ];
          })}
          empty={T(lang, "لا توجد مهام مسندة لك حالياً.", "No tasks are assigned to you right now.")} />
      )}
      <Section title={T(lang, "روابط سريعة", "Quick links")}>
        <p><Link href="/les/assigned">{T(lang, "العينات المسندة", "Assigned samples")}</Link></p>
      </Section>
    </Frame>
  );
}
