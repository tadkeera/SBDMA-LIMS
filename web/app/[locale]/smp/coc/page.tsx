import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { optionLists, toOpts, SEAL_STATUSES } from "@/lib/w1/options";
import { fmtDateTime } from "@/lib/w1/format";

// PG-SMP-COC (M16). Handover, acknowledgement and QA correction. Custody events are append-only (AT-30, AT-31, AT-32).
// Acknowledgement is recorded in custody_acknowledgements (one row per handover event), not in custody_events.
export default async function CocPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/coc");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const me = user?.userId ?? null;
  const [opts, recips] = await Promise.all([
    optionLists(supa),
    hasRole(user, "RECEPTION_OFFICER", "DEPT_MANAGER", "ANALYST") ? supa.rpc("wf_handover_recipients") : Promise.resolve({ data: [], error: null }),
  ]);

  // Handovers addressed to me that have no acknowledgement yet.
  type Ho = { id: string; sample_id: string; event_at_utc: string; seal_status: string | null; samples: { sample_no: string } | { sample_no: string }[] | null };
  let myPending: Ho[] = [];
  let pendingError = false;
  if (me) {
    const { data: ho, error: hoErr } = await supa
      .from("custody_events")
      .select("id, sample_id, event_at_utc, seal_status, samples(sample_no)")
      .eq("event_type", "HANDOVER").eq("to_user_id", me).order("event_at_utc").limit(100);
    pendingError = !!hoErr;
    const ids = ((ho ?? []) as Ho[]).map((h) => h.id);
    const { data: acks } = ids.length ? await supa.from("custody_acknowledgements").select("event_id").in("event_id", ids) : { data: [] };
    const acked = new Set(((acks ?? []) as { event_id: string }[]).map((a) => a.event_id));
    myPending = ((ho ?? []) as Ho[]).filter((h) => !acked.has(h.id));
  }

  const conditionOpts = toOpts(opts.conditionCodes as Record<string, unknown>[], "code", (r) => `${r.code} · ${lang === "ar" ? r.label_ar : r.label_en}`);
  const locOpts = toOpts(opts.locations as Record<string, unknown>[], "id", (r) => `${r.code} · ${r.type ?? ""}`);
  const recipMap = new Map<string, string>();
  for (const r of (recips.data ?? []) as { user_id: string; display_name: string; role_code: string }[]) {
    recipMap.set(r.user_id, `${r.display_name} (${r.role_code})`);
  }
  const recipOpts = [...recipMap].map(([value, label]) => ({ value, label }));

  let events: { id: string; event_type: string; event_at_utc: string; seal_status: string | null; condition_code: string | null; notes: string | null; ack: string | null }[] = [];
  let historyError = false;
  type SampleRow = { id: string; sample_no: string; version: number };
  let sampleRow: SampleRow | null = null;
  if (id) {
    const [s, ev] = await Promise.all([
      supa.from("samples").select("id, sample_no, version").eq("id", id).maybeSingle(),
      supa.from("custody_events").select("id, event_type, event_at_utc, seal_status, condition_code, notes").eq("sample_id", id).order("event_at_utc", { ascending: false }).limit(100),
    ]);
    sampleRow = (s.data ?? null) as SampleRow | null;
    historyError = !!ev.error;
    const list = (ev.data ?? []) as Omit<(typeof events)[number], "ack">[];
    const ids = list.map((e) => e.id);
    const { data: acks } = ids.length ? await supa.from("custody_acknowledgements").select("event_id, acknowledged_at").in("event_id", ids) : { data: [] };
    const ackAt = new Map(((acks ?? []) as { event_id: string; acknowledged_at: string }[]).map((a) => [a.event_id, a.acknowledged_at]));
    events = list.map((e) => ({ ...e, ack: ackAt.get(e.id) ?? null }));
  }
  const isQa = hasRole(user, "QA_OFFICER");
  const isCustodian = hasRole(user, "RECEPTION_OFFICER", "DEPT_MANAGER", "ANALYST");

  return (
    <Frame g={g}>
      {(pendingError || historyError) && <ErrorState text={T(lang, "تعذر تحميل سلسلة الحيازة. رمز التتبع مسجّل.", "Could not load custody. The error is logged.")} />}
      <Section title={T(lang, "استلامات بانتظار إقرارك", "Handovers waiting for your acknowledgement")}>
        {myPending.length === 0 ? <Empty text={T(lang, "لا توجد تسليمات بانتظار إقرارك.", "No handovers are waiting for your acknowledgement.")} /> : (
          myPending.map((e) => {
            const sn = Array.isArray(e.samples) ? e.samples[0]?.sample_no : e.samples?.sample_no;
            return (
              <div key={e.id} className="card" style={{ marginBottom: ".75rem" }}>
                <p className="small"><strong dir="ltr">{sn ?? "—"}</strong> · {fmtDateTime(e.event_at_utc, lang)} · {T(lang, "الختم عند التسليم", "Seal at handover")}: {e.seal_status ?? "—"}</p>
                <ApiForm
                  lang={lang}
                  endpoint={`/api/v1/custody/${e.id}/acknowledge`}
                  submitLabel={T(lang, "إقرار الاستلام", "Acknowledge receipt")}
                  refreshOnSuccess
                  fields={[
                    { name: "observed_seal_status", label: T(lang, "حالة الختم عند الاستلام", "Seal observed at receipt"), type: "select", required: true, options: SEAL_STATUSES },
                    { name: "condition_code", label: T(lang, "رمز الحالة (إن وُجد)", "Condition code (if any)"), type: "select", options: conditionOpts },
                    { name: "notes", label: T(lang, "ملاحظات", "Notes"), type: "textarea" },
                  ]}
                />
              </div>
            );
          })
        )}
      </Section>
      {id && sampleRow && (
        <>
          <Section title={`${T(lang, "سلسلة الحيازة", "Chain of custody")} · ${sampleRow.sample_no}`}>
            <Table
              head={[T(lang, "الوقت (UTC)", "Time (UTC)"), T(lang, "النوع", "Type"), T(lang, "الختم", "Seal"), T(lang, "الرمز", "Code"), T(lang, "الإقرار", "Acknowledged"), T(lang, "ملاحظات", "Notes")]}
              rows={events.map((c) => [
                fmtDateTime(c.event_at_utc, lang), c.event_type, c.seal_status ?? "—", c.condition_code ?? "—",
                c.ack ? fmtDateTime(c.ack, lang) : (c.event_type === "HANDOVER" ? T(lang, "غير مقرّ", "not acknowledged") : "—"), c.notes ?? "—",
              ])}
              empty={T(lang, "لا توجد أحداث حيازة مسجلة لهذه العينة.", "No custody events are recorded for this sample.")}
            />
            <p className="small"><Link href={`/${lang}/smp/detail?id=${id}`}>{T(lang, "← بطاقة العينة", "← Sample card")}</Link></p>
          </Section>
          <Section title={T(lang, "تسليم الحيازة", "Hand over custody")}>
            <ApiForm
              lang={lang}
              endpoint={`/api/v1/samples/${id}/handover`}
              hidden={{ expected_version: Number(sampleRow.version) }}
              disabled={!isCustodian}
              disabledReason={T(lang, "التسليم لموظف الاستقبال أو مدير القسم أو المحلل (الحائز الحالي فقط).", "Handover is for reception, the department manager or the analyst (current custodian only).")}
              submitLabel={T(lang, "تسجيل التسليم", "Record handover")}
              fields={[
                { name: "to_user_id", label: T(lang, "المستلم", "Recipient"), type: "select", required: true, options: recipOpts },
                { name: "to_location_id", label: T(lang, "موقع التسليم", "Handover location"), type: "select", required: true, options: locOpts },
                { name: "seal_status", label: T(lang, "حالة الختم عند التسليم", "Seal at handover"), type: "select", required: true, options: SEAL_STATUSES },
                { name: "notes", label: T(lang, "ملاحظات", "Notes"), type: "textarea" },
              ]}
            />
          </Section>
          {isQa && events.length > 0 && (
            <Section title={T(lang, "تصحيح حدث (QA، حدث تصحيحي مرتبط)", "Correct an event (QA, linked correction)")}>
              <p className="small muted">{T(lang, "الحدث الأصلي لا يتغير. التصحيح يُضاف كحدث مرتبط.", "The original event is never changed. The correction is added as a linked event.")}</p>
              {events.slice(0, 10).map((c) => (
                <div key={c.id} className="card" style={{ marginBottom: ".5rem" }}>
                  <p className="small">{fmtDateTime(c.event_at_utc, lang)} · {c.event_type}</p>
                  <ApiForm
                    lang={lang}
                    endpoint={`/api/v1/custody/${c.id}/correct`}
                    submitLabel={T(lang, "إضافة التصحيح", "Add correction")}
                    fields={[{ name: "reason", label: T(lang, "سبب التصحيح", "Reason for correction"), type: "textarea", required: true }]}
                  />
                </div>
              ))}
            </Section>
          )}
        </>
      )}
      {!id && <p className="small muted">{T(lang, "افتح عينة من سجل العينات لعرض سلسلة حيازتها.", "Open a sample from the register to see its custody chain.")}</p>}
    </Frame>
  );
}
