import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Empty } from "@/lib/w1/ui";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, short, dashOr, type Assignment, type TestDef } from "@/lib/w1/les";

// PG-LES-ASSIGNED (M10, Station 3C-3). Assigned samples grouped by sample. Scope: as in PG-LES-MY-WORK.
export default async function AssignedPage() {
  const g = await guard("/les/assigned");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const [asg, tests] = await Promise.all([apiGet<Assignment[]>("/api/v1/test-assignments"), apiGet<TestDef[]>("/api/v1/tests")]);
  const testName = (id: string) => (tests.ok ? tests.data.find((t) => t.id === id)?.name ?? short(id) : short(id));
  const bySample = new Map<string, Assignment[]>();
  if (asg.ok) for (const a of asg.data) bySample.set(a.sample_id, [...(bySample.get(a.sample_id) ?? []), a]);
  return (
    <Frame g={g}>
      {!asg.ok ? <ErrorState text={LES_ERR(lang, T(lang, "العينات المسندة", "the assigned samples"), asg.code)} /> : (
        <Table
          head={[T(lang, "العينة", "Sample"), T(lang, "الفحوصات المسندة", "Assigned tests"), T(lang, "الجهاز", "Instrument"), ""]}
          rows={[...bySample.entries()].map(([sid, list]) => [
            <code key="s" dir="ltr">{short(sid)}</code>,
            list.map((a) => testName(a.test_id)).join(lang === "ar" ? "، " : ", "),
            dashOr(list[0]?.instrument_id ? short(list[0].instrument_id) : null),
            <Link key="l" href={`/les/run?assignment=${list[0].id}`}>{T(lang, "بدء أو متابعة التشغيل", "Start or continue run")}</Link>,
          ])}
          empty={T(lang, "لا توجد عينات مسندة لك حالياً.", "No samples are assigned to you right now.")} />
      )}
      {!asg.ok ? null : bySample.size === 0 ? <Empty text={T(lang, "لا توجد عينات.", "No samples.")} /> : null}
    </Frame>
  );
}
