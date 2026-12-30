import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-ASSIGN (M05). Write: DEPT_MANAGER only, POST /api/v1/samples/{id}/assignments (AT-03, AT-05). The server refuses 422 (spec, method, qualification or calibration gate), 409 (already assigned) and 403 (scope or role).
// ANALYST cannot assign tests to themselves (the screen does not offer it, the API refuses it).
export default async function AssignPage({ searchParams }: { searchParams: Promise<{ sample?: string }> }) {
  const g = await guard("/tst/assign");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const sp = await searchParams;
  const canAssign = !!user?.roles.includes("DEPT_MANAGER");
  const [samples, tests, mvs, svs, insts, asg] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/samples"),
    apiGet<Record<string, unknown>[]>("/api/v1/tests"),
    apiGet<Record<string, unknown>[]>("/api/v1/method-versions"),
    apiGet<Record<string, unknown>[]>("/api/v1/specification-versions"),
    apiGet<Record<string, unknown>[]>("/api/v1/instruments"),
    apiGet<Record<string, unknown>[]>("/api/v1/test-assignments"),
  ]);
  const sample = rowsOf(samples).find((s) => s.id === sp.sample);
  const err = [samples, tests, mvs, svs, insts, asg].find((x) => !x.ok);
  return (
    <Frame g={g}>
      {err && !err.ok && <ErrorState text={T(lang, `تعذر تحميل بيانات الإسناد (${err.code}).`, `Could not load assignment data (${err.code}).`)} />}
      <Section title={T(lang, "اختيار العينة", "Choose the sample")}>
        <form method="get" className="card">
          <div className="field">
            <label htmlFor="sample">{T(lang, "العينة", "Sample")}</label>
            <select id="sample" name="sample" defaultValue={sp.sample ?? ""}>
              <option value="">{T(lang, "اختر", "Choose")}</option>
              {rowsOf(samples).map((s) => <option key={String(s.id)} value={String(s.id)}>{String(s.sample_no)} · {String(s.status)}</option>)}
            </select>
          </div>
          <button type="submit">{T(lang, "عرض", "Show")}</button>
        </form>
      </Section>
      {canAssign && sample && (
        <Section title={T(lang, "إسناد فحص إلى العينة", "Assign a test to the sample")}>
          <ApiForm lang={lang} endpoint={`/api/v1/samples/${String(sample.id)}/assignments`} submitLabel={T(lang, "إسناد", "Assign")}
            hidden={{ expected_version: Number(sample.version) }}
            fields={[
              { name: "test_id", label: T(lang, "الفحص", "Test"), type: "select", required: true, options: rowsOf(tests).map((t) => ({ value: String(t.id), label: `${t.code} · ${t.name}` })) },
              { name: "method_version_id", label: T(lang, "إصدار الطريقة (Effective فقط)", "Method version (Effective only)"), type: "select", required: true, options: rowsOf(mvs).map((m) => ({ value: String(m.id), label: `${m.version_label} · ${m.approval_status}` })) },
              { name: "spec_version_id", label: T(lang, "إصدار المواصفة (معتمد وساري)", "Spec version (approved and in effect)"), type: "select", required: true, options: rowsOf(svs).map((s) => ({ value: String(s.id), label: `${s.version_label}` })) },
              { name: "analyst_id", label: T(lang, "معرّف المحلل (UUID)", "Analyst user ID (UUID)"), type: "text", required: true, dir: "ltr", hint: T(lang, "قائمة المحللين غير متاحة بعد (GAP-2C3-ANALYST-PICKER)", "Analyst list not available yet (GAP-2C3-ANALYST-PICKER)") },
              { name: "instrument_id", label: T(lang, "الجهاز (اختياري)", "Instrument (optional)"), type: "select", options: rowsOf(insts).map((i) => ({ value: String(i.id), label: String(i.asset_code) })) },
            ]} />
        </Section>
      )}
      {!canAssign && <p className="small muted">{T(lang, "الإسناد لمدير القسم فقط. هذه الشاشة للعرض لدورك.", "Assignment is for the department manager only. This screen is read-only for your role.")}</p>}
      <Section title={T(lang, "الإسنادات الحالية", "Current assignments")}>
        {!asg.ok ? null : (
          <Table head={[T(lang, "العينة", "Sample"), T(lang, "الفحص", "Test"), T(lang, "المحلل", "Analyst"), T(lang, "الجهاز", "Instrument")]}
            rows={rowsOf(asg).map((a) => [String(a.sample_id).slice(0, 8), String(a.test_id).slice(0, 8), String(a.analyst_id).slice(0, 8), a.instrument_id ? String(a.instrument_id).slice(0, 8) : "—"])}
            empty={T(lang, "لا توجد إسنادات.", "No assignments.")} />
        )}
      </Section>
      {!sample && <Empty text={T(lang, "اختر عينة لعرض نموذج الإسناد.", "Choose a sample to show the assignment form.")} />}
      <Badge tone="ok">{T(lang, "بوابة الإسناد على الخادم (AT-03)", "Assignment gate on the server (AT-03)")}</Badge>
    </Frame>
  );
}
