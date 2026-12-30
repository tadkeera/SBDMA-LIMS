import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty, Badge, Std21 } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, SOURCES, type Spec, dash } from "@/lib/w1/spec";

// PG-TST-SPECS (M06, Station 3C-1). Read through /api/v1/wf3; writes through the same API (ApiForm).
export default async function SpecListPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/tst/specs");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canManage = hasRole(user, "QA_OFFICER");
  const res = await apiGet<Spec[]>("/api/v1/wf3/specifications");
  const q = (sp.q ?? "").trim().toLowerCase();
  const all = res.ok ? res.data : [];
  const rows = all.filter((s) => !q || [s.code, s.source_standard, s.scope].some((v) => (v ?? "").toLowerCase().includes(q)));
  return (
    <Frame g={g}>
      <form method="get" className="card" style={{ display: "flex", gap: 8, alignItems: "end", flexWrap: "wrap" }} role="search">
        <label style={{ display: "grid", gap: 4 }}>
          <span>{T(lang, "بحث بالرمز أو المصدر أو النطاق", "Search by code, source or scope")}</span>
          <input name="q" defaultValue={sp.q ?? ""} dir="auto" />
        </label>
        <button type="submit" className="btn">{T(lang, "بحث", "Search")}</button>
      </form>
      {!res.ok ? <ErrorState text={SPEC_ERR(lang, T(lang, "قائمة المواصفات", "the specification list"), res.code)} /> : (
        <Table
          head={[T(lang, "الرمز", "Code"), T(lang, "المصدر الدستوري", "Source standard"), T(lang, "النطاق", "Scope"),
            T(lang, "الحالة", "Status"), T(lang, "الإصدارات", "Versions"), T(lang, "الحدود", "Limits"),
            T(lang, "آخر إصدار معتمد", "Latest approved"), ""]}
          rows={rows.map((s) => [
            <code key="c" dir="ltr">{s.code}</code>,
            dash(s.source_standard), dash(s.scope),
            s.is_active ? <Badge key="a" tone="ok">{T(lang, "نشطة", "Active")}</Badge> : <Badge key="a" tone="warn">{T(lang, "معطّلة", "Disabled")}</Badge>,
            String(s.version_count), String(s.limit_count), dash(s.latest_approved_label),
            <Link key="l" href={`/${lang}/tst/spec-versions?spec=${s.id}`}>{T(lang, "الإصدارات", "Versions")}</Link>,
          ])}
          empty={T(lang, "لا توجد مواصفات مسجلة مطابقة لمعايير البحث.", "No specifications match the search.")} />
      )}
      {res.ok && rows.length === 0 && canManage && (
        <div style={{ margin: "8px 0" }}><a href="#create-spec" className="btn">{T(lang, "إنشاء مواصفة جديدة", "Create a new specification")}</a></div>
      )}
      {res.ok && all.length === 0 && !canManage && <Empty text={T(lang, "تعرض هذه الصفحة المواصفات المرتبطة بمهامك فقط.", "This page shows only the specifications linked to your tasks.")} />}
      {canManage && (
        <Section title={T(lang, "إنشاء مواصفة جديدة", "Create a new specification")}>
          <div id="create-spec" />
          <ApiForm lang={lang} endpoint="/api/v1/wf3/specifications" submitLabel={T(lang, "حفظ المواصفة", "Save specification")} refreshOnSuccess
            fields={[
              { name: "code", label: T(lang, "رمز المواصفة (فريد)", "Specification code (unique)"), type: "text", required: true, dir: "ltr" },
              { name: "source_standard", label: T(lang, "المصدر الدستوري", "Source standard"), type: "select", required: true,
                options: SOURCES.map((s) => ({ value: s, label: s })) },
              { name: "scope", label: T(lang, "نطاق التطبيق", "Scope of application"), type: "text", required: true },
            ]} />
        </Section>
      )}
      {canManage && rows.length > 0 && (
        <Section title={T(lang, "تفعيل أو تعطيل مواصفة", "Enable or disable a specification")}>
          {rows.map((s) => (
            <details key={s.id} className="card">
              <summary><code dir="ltr">{s.code}</code> — {s.is_active ? T(lang, "نشطة", "Active") : T(lang, "معطّلة", "Disabled")}</summary>
              <ApiForm lang={lang} endpoint={`/api/v1/wf3/specifications/${s.id}/active`} submitLabel={T(lang, "تطبيق", "Apply")} refreshOnSuccess
                fields={[
                  { name: "active", label: T(lang, "الحالة المطلوبة", "Requested state"), type: "select", required: true,
                    defaultValue: s.is_active ? "false" : "true",
                    options: [{ value: "true", label: T(lang, "نشطة", "Active") }, { value: "false", label: T(lang, "معطّلة", "Disabled") }] },
                  { name: "reason", label: T(lang, "سبب التغيير", "Reason for change"), type: "text", required: true },
                ]} />
            </details>
          ))}
        </Section>
      )}
      <Std21 lang={lang} source="specifications" />
    </Frame>
  );
}
