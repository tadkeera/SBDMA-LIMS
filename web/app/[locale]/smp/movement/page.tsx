import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { optionLists, toOpts } from "@/lib/w1/options";
import { fmtDateTime } from "@/lib/w1/format";

// PG-SMP-MOVEMENT. Internal storage movement. Records no move to the same location (server rule), and a change of custodian is a custody event.
export default async function MovementPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/movement");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  if (!id) return <Frame g={g}><Empty text={T(lang, "افتح عينة من سجل العينات.", "Open a sample from the register.")} /></Frame>;
  const supa = await createSupabaseServerClient();
  const [s, mov, opts] = await Promise.all([
    supa.from("samples").select("id, sample_no, status, version").eq("id", id).maybeSingle(),
    supa.from("sample_movements").select("id, from, to_location, occurred_at, reason").eq("sample_id", id).order("occurred_at", { ascending: false }).limit(100),
    optionLists(supa),
  ]);
  if (!s.data) return <Frame g={g}><ErrorState text={T(lang, "العينة غير موجودة أو لا تملك صلاحية عرضها.", "The sample does not exist or you may not view it.")} /></Frame>;
  const sample = s.data;
  const locOpts = toOpts(opts.locations as Record<string, unknown>[], "id", (r) => `${r.code} · ${r.type ?? ""}`);
  const canMove = hasRole(user, "RECEPTION_OFFICER", "ANALYST", "DEPT_MANAGER");
  const closed = ["Rejected", "Cancelled", "Archived"].includes(sample.status);
  return (
    <Frame g={g}>
      <p className="small"><Link href={`/${lang}/smp/detail?id=${id}`}>{T(lang, "← بطاقة العينة", "← Sample card")}</Link> · <code dir="ltr">{sample.sample_no}</code></p>
      <Section title={T(lang, "سجل الحركات", "Movement log")}>
        {mov.error ? <ErrorState text={T(lang, "تعذر تحميل الحركات.", "Could not load movements.")} /> : (
          <Table
            head={[T(lang, "الوقت", "Time"), T(lang, "من", "From"), T(lang, "إلى", "To"), T(lang, "السبب", "Reason")]}
            rows={(mov.data ?? []).map((m) => [fmtDateTime(m.occurred_at, lang), m.from ? <code key="f">{String(m.from).slice(0, 8)}</code> : "—", <code key="t">{String(m.to_location).slice(0, 8)}</code>, m.reason ?? "—"])}
            empty={T(lang, "لم تُسجل حركات نقل لهذه العينة بعد (ما زالت في موقع استلامها).", "No movements are recorded yet (the sample is still at its intake location).")}
          />
        )}
      </Section>
      <Section title={T(lang, "تسجيل حركة", "Record a movement")}>
        <ApiForm
          lang={lang}
          endpoint={`/api/v1/samples/${id}/move`}
          hidden={{ expected_version: Number(sample.version) }}
          disabled={!canMove || closed}
          disabledReason={closed ? T(lang, "العينة مغلقة ولا تقبل حركات.", "The sample is closed and cannot be moved.") : T(lang, "الحركة لموظف الاستقبال أو مدير القسم أو المحلل المسؤول عن الحيازة.", "Movements are for reception, the department manager or the custodian analyst.")}
          submitLabel={T(lang, "تسجيل الحركة", "Record movement")}
          fields={[
            { name: "to_location_id", label: T(lang, "الموقع الجديد", "New location"), type: "select", required: true, options: locOpts },
            { name: "reason", label: T(lang, "السبب", "Reason"), type: "textarea", required: true },
          ]}
        />
      </Section>
    </Frame>
  );
}
