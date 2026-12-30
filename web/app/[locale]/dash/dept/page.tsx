import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Std21, Table, ErrorState, Badge } from "@/lib/w1/ui";
import { isStale } from "@/lib/w1/aggregate";
import { fmtDateTime } from "@/lib/w1/format";

// PG-DASH-DEPT. Department directory with instrument counts and snapshot freshness.
// Per-department sample attribution is not in the schema yet (lab mapping pending), so it is not shown as a figure.
export default async function DeptPage() {
  const g = await guard("/dash/dept");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [depts, instr, cap] = await Promise.all([
    supa.from("departments").select("id, code, name").order("code").limit(200),
    supa.from("instruments").select("department_id, status").limit(2000),
    supa.from("analyst_capacity_snapshots").select("captured_at, available_minutes, assigned_minutes").order("captured_at", { ascending: false }).limit(200),
  ]);
  const err = depts.error || instr.error || cap.error;
  const instrByDept: Record<string, number> = {};
  for (const i of (instr.data ?? []) as { department_id: string | null }[]) {
    if (i.department_id) instrByDept[i.department_id] = (instrByDept[i.department_id] ?? 0) + 1;
  }
  const latest = (cap.data ?? [])[0]?.captured_at as string | undefined;
  return (
    <Frame g={g}>
      <Std21 lang={lang} source="departments, instruments, analyst_capacity_snapshots" />
      {err && <ErrorState text={T(lang, "تعذر تحميل بيانات الأقسام. رمز التتبع مسجّل.", "Could not load department data. The error is logged.")} />}
      <Section title={T(lang, "الأقسام", "Departments")}>
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "الاسم", "Name"), T(lang, "الأجهزة", "Instruments")]}
          rows={((depts.data ?? []) as { id: string; code: string; name: string }[]).map((d) => [d.code, d.name, instrByDept[d.id] ?? 0])}
          empty={T(lang, "لا توجد أقسام ضمن نطاقك.", "No departments in your scope.")}
        />
      </Section>
      <Section title={T(lang, "حداثة لقطات السعة", "Capacity snapshot freshness")}>
        <p className="small">{T(lang, "آخر لقطة", "Latest snapshot")}: {fmtDateTime(latest, lang)} {isStale(latest) ? <Badge tone="warn">{T(lang, "قديمة", "stale")}</Badge> : <Badge tone="ok">{T(lang, "محدثة", "current")}</Badge>}</p>
        <p className="small muted">{T(lang, "الأجهزة المتوقفة لا تدخل في السعة المتاحة (AT-22). إسناد العينات للأقسام يحتاج تأكيد المختبر ولم يُعرض كرقم.", "Stopped instruments are excluded from available capacity (AT-22). Attributing samples to departments needs lab confirmation and is not shown as a figure.")}</p>
      </Section>
    </Frame>
  );
}
