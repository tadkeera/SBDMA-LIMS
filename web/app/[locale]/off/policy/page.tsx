import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { BlockedOffline, Gap } from "@/components/w6/Notices";
import { ConnectionBadge } from "@/components/w6/OfflinePanels";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-POLICY (M20, Station 6C-2). Online only. Read: SUPER_ADMIN, QA_OFFICER, LAB_DIRECTOR, AUDITOR.
// Write form for SUPER_ADMIN and QA_OFFICER (CSV). The DB guard of wf6_off_set_policy_rule is QA_OFFICER only (GAP-6C2-11).
export default async function OffPolicyPage() {
  const g = await guard("/off/policy");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/offline/policies");
  const canWrite = hasRole(user, "SUPER_ADMIN") || hasRole(user, "QA_OFFICER");
  return (
    <Frame g={g}>
      <ConnectionBadge lang={lang} />
      <BlockedOffline lang={lang} />
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل السياسات (${r.code}).`, `Could not load policies (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "معرّف الدور", "Role id"), T(lang, "العملية", "Operation"), T(lang, "فئة البيانات", "Data class"), T(lang, "وضع دون اتصال", "Offline mode"), T(lang, "max_age", "max_age"), T(lang, "مسح عند الخروج", "Wipe on logout"), T(lang, "الإصدار", "Version")]}
          rows={rowsOf(r).map((x) => [
            <code key="r" dir="ltr">{String(x.role_id ?? "—").slice(0, 8)}</code>, <span key="o" dir="ltr">{String(x.operation ?? "—")}</span>,
            <span key="c" dir="ltr">{String(x.data_class ?? "—")}</span>, <span key="m" dir="ltr">{String(x.offline_mode ?? "—")}</span>,
            String(x.max_age ?? "—"), x.wipe_on_logout ? T(lang, "نعم", "Yes") : T(lang, "لا", "No"), String(x.version ?? "—"),
          ])}
          empty={T(lang, "لا توجد قواعد سياسة دون اتصال.", "No offline policy rules exist.")}
        />
      )}
      {canWrite && (
        <Section title={T(lang, "ضبط قاعدة سياسة", "Set a policy rule")}>
          <ActionPanel lang={lang} title={T(lang, "قاعدة جديدة", "New rule")} endpoint="/api/v1/wf6/offline/policies"
            note={T(lang, "العمليات الست المحظورة (ADR-006) تُرفض خادمياً.", "The six prohibited operations (ADR-006) are refused by the server.")}
            fields={[
              { name: "role_code", label: T(lang, "كود الدور", "Role code"), required: true, dir: "ltr" },
              { name: "operation", label: T(lang, "العملية", "Operation"), required: true, dir: "ltr" },
              { name: "data_class", label: T(lang, "فئة البيانات", "Data class"), required: true, dir: "ltr" },
              { name: "offline_mode", label: T(lang, "وضع دون اتصال", "Offline mode"), type: "select", required: true, options: [
                { value: "DISABLED", label: "DISABLED" }, { value: "READ_CACHE", label: "READ_CACHE" }, { value: "DRAFT_ONLY", label: "DRAFT_ONLY" }] },
              { name: "max_age", label: "max_age", type: "number", required: true },
              { name: "wipe_on_logout", label: T(lang, "مسح عند الخروج", "Wipe on logout"), type: "select", required: true, options: [
                { value: "true", label: T(lang, "نعم", "Yes") }, { value: "false", label: T(lang, "لا", "No") }] },
            ]}
            submitLabel={T(lang, "حفظ القاعدة", "Save rule")} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C2-11" ar="زر الحفظ يظهر لـ SUPER_ADMIN وفق CSV، لكن 6B تقصر التعديل على QA_OFFICER فيُرفض SUPER_ADMIN بالـ API." en="The save form shows for SUPER_ADMIN (CSV), but 6B restricts edits to QA_OFFICER, so SUPER_ADMIN is refused by the API." />
      <Gap lang={lang} id="GAP-6C2-12" ar="لا يعرض الجدول اسم الدور بل معرّفه، ولا يوجد سجل تغييرات لكل قاعدة في الواجهة، ولا مسار موافقة Change Control (AT-28)." en="The table shows the role id, not the role name; there is no per-rule change history in the UI and no Change Control approval route (AT-28)." />
    </Frame>
  );
}
