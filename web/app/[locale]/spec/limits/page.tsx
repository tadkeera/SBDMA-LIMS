import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, COMPARATORS, COMPARATOR_LABEL, type LimitSet, type Unit, limitText, dash } from "@/lib/w1/spec";

// PG-SPEC-LIMITS (M06, Station 3C-1). Only QA_OFFICER adds limits, and only to a draft. Approved versions are frozen (SPEC_VERSION_LOCKED).
export default async function LimitsPage({ searchParams }: { searchParams: Promise<{ version?: string; spec?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/spec/limits");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canEdit = hasRole(user, "QA_OFFICER");
  const versionId = sp.version ?? "";
  if (!versionId) return <Frame g={g}><Empty text={T(lang, "اختر إصداراً من صفحة إصدارات المواصفة أولاً.", "Choose a version from the specification versions page first.")} /></Frame>;
  const set = await apiGet<LimitSet>(`/api/v1/wf3/spec-versions/${versionId}/limits`);
  const units = await apiGet<Unit[]>("/api/v1/units");
  const back = sp.spec ? `/${lang}/tst/spec-versions?spec=${sp.spec}` : `/${lang}/tst/specs`;
  return (
    <Frame g={g}>
      <p><Link href={back}>{T(lang, "← الإصدارات", "← Versions")}</Link></p>
      {!set.ok ? <ErrorState text={SPEC_ERR(lang, T(lang, "حدود الإصدار", "the version limits"), set.code)} /> : (
        <>
          <h2>
            <code dir="ltr">{dash(set.data.version_label)}</code>{" "}
            {set.data.is_approved ? <Badge tone="ok">{T(lang, "معتمد ومجمّد", "Approved, locked")}</Badge> : <Badge tone="warn">{T(lang, "مسودة", "Draft")}</Badge>}
          </h2>
          <Table
            head={[T(lang, "المعامل", "Parameter"), T(lang, "أداة المقارنة", "Comparator"), T(lang, "الحد", "Limit"), T(lang, "الوحدة", "Unit")]}
            rows={set.data.limits.map((l) => [
              <span key="p" dir="auto">{l.parameter}</span>, COMPARATOR_LABEL(lang, l.comparator),
              <span key="l" dir="ltr">{limitText(l)}</span>, <span key="u" dir="ltr">{dash(l.unit_code)}</span>,
            ])}
            empty={T(lang, "لم تُضف حدود لهذا الإصدار بعد. لا يمكن اعتماده قبل إضافة حد واحد على الأقل.", "No limits have been added to this version yet. It cannot be approved until at least one limit exists.")} />
        </>
      )}
      {canEdit && set.ok && !set.data.is_approved && units.ok && (
        <Section title={T(lang, "إضافة حد", "Add a limit")}>
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/spec-versions/${versionId}/limits`} submitLabel={T(lang, "حفظ الحد", "Save limit")} refreshOnSuccess
            fields={[
              { name: "parameter", label: T(lang, "المعامل", "Parameter"), type: "text", required: true },
              { name: "comparator", label: T(lang, "أداة المقارنة", "Comparator"), type: "select", required: true,
                options: COMPARATORS.map((c) => ({ value: c, label: COMPARATOR_LABEL(lang, c) })) },
              { name: "lower", label: T(lang, "الحد الأدنى", "Lower"), type: "number", step: "any" },
              { name: "upper", label: T(lang, "الحد الأعلى", "Upper"), type: "number", step: "any", hint: T(lang, "الحد الأدنى يجب ألا يتجاوز الأعلى.", "Lower must not exceed upper.") },
              { name: "unit_id", label: T(lang, "الوحدة", "Unit"), type: "select", options: units.data.map((u) => ({ value: u.id, label: u.code })) },
              { name: "qualitative_rule", label: T(lang, "القاعدة الوصفية (للوصفي فقط)", "Qualitative rule (qualitative only)"), type: "text" },
            ]} />
        </Section>
      )}
      {canEdit && set.ok && set.data.is_approved && <Empty text={T(lang, "الإصدار معتمد ومجمّد؛ لا يمكن تعديل حدوده.", "This version is approved and locked; its limits cannot change.")} />}
    </Frame>
  );
}
