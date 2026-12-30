import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Table, Empty, ErrorState } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";

// PG-SMP-TIMELINE. Read only. Merges audit events, custody events and movements of one sample, in UTC order.
export default async function TimelinePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/timeline");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  if (!id) return <Frame g={g}><Empty text={T(lang, "افتح عينة من سجل العينات.", "Open a sample from the register.")} /></Frame>;
  const supa = await createSupabaseServerClient();
  const [audit, cust, mov] = await Promise.all([
    supa.from("audit_events").select("occurred_at, action, reason, actor, correlation_id").like("entity", `samples:${id}%`).order("occurred_at").limit(500),
    supa.from("custody_events").select("event_at_utc, event_type, seal_status, notes").eq("sample_id", id).order("event_at_utc").limit(500),
    supa.from("sample_movements").select("occurred_at, from, to_location, reason").eq("sample_id", id).order("occurred_at").limit(500),
  ]);
  const err = audit.error || cust.error || mov.error;
  const isAnalyst = hasRole(user, "ANALYST") && !hasRole(user, "RECEPTION_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "TECH_REVIEWER", "AUTH_APPROVER");
  type Ev = { at: string; kind: string; detail: string; corr: string };
  const events: Ev[] = [
    ...((audit.data ?? []) as { occurred_at: string; action: string; reason: string | null; actor: string | null; correlation_id: string | null }[]).map((a) => ({
      at: a.occurred_at, kind: a.action, detail: `${a.reason ?? ""}${isAnalyst ? "" : ` · actor ${String(a.actor ?? "—").slice(0, 8)}`}`, corr: a.correlation_id ?? "",
    })),
    ...((cust.data ?? []) as { event_at_utc: string; event_type: string; seal_status: string | null; notes: string | null }[]).map((c) => ({
      at: c.event_at_utc, kind: `CUSTODY ${c.event_type}`, detail: `${c.seal_status ?? ""} ${c.notes ?? ""}`.trim(), corr: "",
    })),
    ...((mov.data ?? []) as { occurred_at: string; reason: string | null }[]).map((m) => ({
      at: m.occurred_at, kind: "MOVEMENT", detail: m.reason ?? "", corr: "",
    })),
  ].sort((a, b) => (a.at < b.at ? -1 : 1));
  return (
    <Frame g={g}>
      <p className="small"><Link href={`/${lang}/smp/detail?id=${id}`}>{T(lang, "← بطاقة العينة", "← Sample card")}</Link></p>
      {err ? <ErrorState text={T(lang, "تعذر تحميل الخط الزمني. رمز التتبع مسجّل.", "Could not load the timeline. The error is logged.")} /> : (
        <Table
          head={[T(lang, "الوقت", "Time"), T(lang, "الحدث", "Event"), T(lang, "التفاصيل", "Details"), T(lang, "معرّف التتبع", "Correlation ID")]}
          rows={events.map((e) => [fmtDateTime(e.at, lang), e.kind, e.detail, e.corr ? <code key="c" dir="ltr">{e.corr.slice(0, 8)}</code> : "—"])}
          empty={T(lang, "لا توجد أحداث مسجلة لهذه العينة.", "No events are recorded for this sample.")}
        />
      )}
      <p className="small muted">{T(lang, "للقراءة فقط. التوقيت المعروض بتوقيت الموقع، والتخزين بالتوقيت العالمي UTC.", "Read only. Shown in site time; stored in UTC.")}</p>
    </Frame>
  );
}
