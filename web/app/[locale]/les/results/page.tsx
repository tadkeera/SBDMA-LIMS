import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, dashOr, UUID_RE, type Assignment, type ResultRow, type TestDef, type Unit } from "@/lib/w1/les";

// PG-LES-RESULTS (M10, Station 3C-3). AT-06: rounding and display value come from the DB (HALF_UP, DEC-57/60).
// Results are labelled owner-approved and not yet confirmed by the lab (file 15).
export default async function ResultsPage({ searchParams }: { searchParams: Promise<{ run?: string; assignment?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/results");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const runId = sp.run ?? "";
  if (!UUID_RE.test(runId)) {
    return <Frame g={g}><Empty text={T(lang, "اختر تشغيلاً من «مساحة تنفيذ التشغيل» أولاً.", "Choose a run from the run workspace first.")} /></Frame>;
  }
  const canEnter = hasRole(user, "ANALYST");
  const asg = sp.assignment ?? "";
  const [res, tests, units, asgs] = await Promise.all([
    apiGet<ResultRow[]>(`/api/v1/wf3/runs/${runId}/results`),
    apiGet<TestDef[]>("/api/v1/tests"),
    apiGet<Unit[]>("/api/v1/units"),
    UUID_RE.test(asg) ? apiGet<Assignment[]>("/api/v1/test-assignments") : Promise.resolve(null),
  ]);
  // Only the test on this run's assignment can be entered (the DB rejects others with TEST_NOT_ON_ASSIGNMENT).
  const assignedTestId = asgs && asgs.ok ? rowsOf(asgs).find((a) => a.id === asg)?.test_id ?? null : null;
  const entryTests = tests.ok ? tests.data.filter((t) => t.id === assignedTestId) : [];
  // The DB requires the unit to match the test's unit ("unit does not match the parameter unit"), so only that unit is offered.
  const testUnitId = entryTests[0]?.unit_id ?? null;
  return (
    <Frame g={g}>
      <p><Link href="/les/run">{T(lang, "← مساحة تنفيذ التشغيل", "← Run workspace")}</Link></p>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      {!res.ok ? <ErrorState text={LES_ERR(lang, T(lang, "النتائج", "the results"), res.code)} /> : (
        <Table
          head={[T(lang, "الاختبار", "Test"), T(lang, "القيمة الخام", "Raw value"), T(lang, "القيمة المعروضة", "Display value"),
            T(lang, "التقريب", "Rounding"), T(lang, "المحدِّد", "Qualifier"), T(lang, "الإصدار", "Version")]}
          rows={res.data.map((r) => [
            dashOr(r.test_name ?? r.test_code),
            <span key="v" dir="ltr">{dashOr(r.value_numeric ?? r.value_text)}</span>,
            <span key="d" dir="ltr">{dashOr(r.result_display_value)}</span>,
            <span key="r" dir="ltr">{dashOr(r.rounding_applied)}</span>,
            dashOr(r.qualifier),
            <span key="n" dir="ltr">{dashOr(r.version_no)}</span>,
          ])}
          empty={T(lang, "لا توجد نتائج مسجّلة لهذا التشغيل بعد.", "No results are recorded for this run yet.")} />
      )}
      {canEnter && entryTests.length > 0 && (
        <Section title={T(lang, "تسجيل نتيجة", "Record a result")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/results" hidden={{ run_id: runId }} submitLabel={T(lang, "حفظ النتيجة", "Save result")} refreshOnSuccess
            fields={[
              { name: "test_definition_id", label: T(lang, "الاختبار", "Test"), type: "select", required: true,
                options: entryTests.map((t) => ({ value: t.id, label: `${t.name} (${t.result_type})` })) },
              { name: "value_numeric", label: T(lang, "القيمة العددية", "Numeric value"), type: "number", step: "any", dir: "ltr" },
              { name: "value_text", label: T(lang, "القيمة النصية", "Text value"), type: "text" },
              { name: "unit_id", label: T(lang, "الوحدة", "Unit"), type: "select", required: !!testUnitId, defaultValue: testUnitId ?? undefined,
                options: testUnitId && units.ok ? units.data.filter((u) => u.id === testUnitId).map((u) => ({ value: u.id, label: `${u.code} — ${u.name}` })) : [] },
              { name: "qualifier", label: T(lang, "المحدِّد (اختياري)", "Qualifier (optional)"), type: "text" },
            ]} />
        </Section>
      )}
      {!canEnter && <Empty text={T(lang, "عرض فقط لدورك.", "View only for your role.")} />}
    </Frame>
  );
}
