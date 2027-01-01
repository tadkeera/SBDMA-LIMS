import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import ActionPanel from "@/components/w6/ActionPanel";
import { Gap } from "@/components/w6/Notices";
import { ConnectionBadge } from "@/components/w6/OfflinePanels";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-OFF-CONFLICTS (M20, Station 6C-2). Online only. No last-write-wins: a conflict is decided by a person.
// Propose: ANALYST, RECEPTION_OFFICER (operation owner). Decide: DEPT_MANAGER, QA_OFFICER (DB guard of wf6_off_decide_conflict).
export default async function OffConflictsPage() {
  const g = await guard("/off/conflicts");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/wf6/offline/conflicts");
  const canPropose = hasRole(user, "ANALYST") || hasRole(user, "RECEPTION_OFFICER");
  const canDecide = hasRole(user, "DEPT_MANAGER") || hasRole(user, "QA_OFFICER");
  return (
    <Frame g={g}>
      <ConnectionBadge lang={lang} />
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل التعارضات (${r.code}).`, `Could not load conflicts (${r.code}).`)} /> : (
        <Table
          head={[T(lang, "معرّف العنصر", "Queue item"), T(lang, "نسخة الخادم", "Server version"), T(lang, "نسخة الجهاز", "Device version"), T(lang, "النوع", "Conflict type"), T(lang, "الحالة", "Resolution status"), T(lang, "حُسم (UTC)", "Resolved (UTC)")]}
          rows={rowsOf(r).map((x) => [
            <code key="q" dir="ltr">{String(x.queue_item_id ?? "—").slice(0, 8)}</code>, String(x.server_version ?? "—"), String(x.client_version ?? "—"),
            String(x.conflict_type ?? "—"), String(x.resolution_status ?? "—"), <span key="r" dir="ltr">{String(x.resolved_at ?? "—").slice(0, 19)}</span>,
          ])}
          empty={T(lang, "لا توجد تعارضات مزامنة مفتوحة حالياً.", "No open sync conflicts right now.")}
        />
      )}
      {canPropose && (
        <Section title={T(lang, "اقتراح حل", "Propose a resolution")}>
          <ActionPanel lang={lang} title={T(lang, "اقتراح", "Propose")} endpoint="/api/v1/wf6/offline/conflicts/{id}/propose"
            pathParam={{ label: T(lang, "معرّف التعارض (UUID)", "Conflict id (UUID)"), placeholder: "00000000-0000-0000-0000-000000000000" }}
            fields={[{ name: "resolution", label: T(lang, "الحل المقترح", "Proposed resolution"), type: "select", required: true, options: [
              { value: "KEEP_SERVER", label: T(lang, "اعتماد نسخة الخادم", "Keep server version") },
              { value: "KEEP_CLIENT", label: T(lang, "اعتماد نسخة الجهاز", "Keep device version") },
              { value: "MERGE_MANUAL", label: T(lang, "دمج يدوي", "Merge manually") }] }]}
            submitLabel={T(lang, "إرسال الاقتراح", "Send proposal")} />
        </Section>
      )}
      {canDecide && (
        <Section title={T(lang, "اعتماد القرار", "Approve the decision")}>
          <ActionPanel lang={lang} title={T(lang, "القرار", "Decision")} endpoint="/api/v1/wf6/offline/conflicts/{id}/decision"
            pathParam={{ label: T(lang, "معرّف التعارض (UUID)", "Conflict id (UUID)"), placeholder: "00000000-0000-0000-0000-000000000000" }}
            fields={[{ name: "decision", label: T(lang, "القرار", "Decision"), type: "select", required: true, options: [
              { value: "APPROVED", label: T(lang, "اعتماد", "Approve") }, { value: "REJECTED", label: T(lang, "رفض", "Reject") }] }]}
            submitLabel={T(lang, "تسجيل القرار", "Record decision")} />
        </Section>
      )}
      <Gap lang={lang} id="GAP-6C2-04" ar="لا يوجد في 6B سبب إلزامي للحل ولا خيار «إعادة التقديم كتصحيح»؛ القرار يُسجَّل بالاعتماد أو الرفض فقط." en="6B has no mandatory reason field and no 'resubmit as correction' option; the decision is approve or reject only." />
    </Frame>
  );
}
