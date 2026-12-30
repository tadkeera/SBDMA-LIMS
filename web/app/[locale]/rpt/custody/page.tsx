import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState, Std21 } from "@/lib/w1/ui";
import { fmtDateTime } from "@/lib/w1/format";
import { INTACT } from "@/lib/w1/options";

// PG-RPT-CUSTODY. Custody report with filters and a row limit. Exceptions are: seal not intact, a condition code, or a handover not yet acknowledged.
const ROW_LIMIT = 1000;

type Row = {
  id: string; event_type: string; event_at_utc: string; seal_status: string | null; condition_code: string | null;
  samples: { sample_no: string } | { sample_no: string }[] | null;
};

export default async function CustodyReportPage({ searchParams }: { searchParams: Promise<{ sample?: string; from?: string; to?: string; exceptions?: string }> }) {
  const g = await guard("/rpt/custody");
  const { lang } = g;
  const sp = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  if (sp.from && sp.to && sp.from > sp.to) {
    return <Frame g={g}><ErrorState text={T(lang, "تاريخ البداية يجب أن يكون قبل تاريخ النهاية.", "The start date must be before the end date.")} /></Frame>;
  }
  const supa = await createSupabaseServerClient();
  let q = supa.from("custody_events").select("id, event_type, event_at_utc, seal_status, condition_code, samples(sample_no)")
    .order("event_at_utc", { ascending: false }).limit(ROW_LIMIT + 1);
  if (sp.from) q = q.gte("event_at_utc", sp.from);
  if (sp.to) q = q.lte("event_at_utc", `${sp.to}T23:59:59Z`);
  const { data, error } = await q;
  let rows = (data ?? []) as unknown as Row[];
  const overLimit = rows.length > ROW_LIMIT;
  if (overLimit) rows = rows.slice(0, ROW_LIMIT);

  // Acknowledgements live in custody_acknowledgements (one row per handover event).
  const handoverIds = rows.filter((r) => r.event_type === "HANDOVER").map((r) => r.id);
  const { data: acks, error: ackErr } = handoverIds.length
    ? await supa.from("custody_acknowledgements").select("event_id, acknowledged_at").in("event_id", handoverIds)
    : { data: [], error: null };
  const ackAt = new Map(((acks ?? []) as { event_id: string; acknowledged_at: string }[]).map((a) => [a.event_id, a.acknowledged_at]));

  const sn = (r: Row) => (Array.isArray(r.samples) ? r.samples[0]?.sample_no : r.samples?.sample_no) ?? "";
  const isException = (r: Row) =>
    (r.seal_status !== null && r.seal_status !== INTACT) || r.condition_code !== null ||
    (r.event_type === "HANDOVER" && !ackAt.has(r.id));
  let filtered = rows;
  if (sp.sample) filtered = filtered.filter((r) => sn(r).toLowerCase().includes(sp.sample!.toLowerCase()));
  if (sp.exceptions === "1") filtered = filtered.filter(isException);
  const ackCell = (r: Row) => (r.event_type !== "HANDOVER" ? "—" : ackAt.has(r.id) ? fmtDateTime(ackAt.get(r.id), lang) : T(lang, "غير مقرّ", "not acknowledged"));

  const csv = [
    ["sample_no", "event_type", "event_at_utc", "seal_status", "condition_code", "acknowledged_at"].join(","),
    ...filtered.map((r) => [sn(r), r.event_type, r.event_at_utc, r.seal_status ?? "", r.condition_code ?? "", ackAt.get(r.id) ?? ""]
      .map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")),
  ].join("\n");
  const href = `data:text/csv;charset=utf-8,${encodeURIComponent("\ufeff" + csv)}`;

  return (
    <Frame g={g}>
      <Std21 lang={lang} source="custody_events, custody_acknowledgements, samples" period={sp.from || sp.to ? `${sp.from ?? "…"} → ${sp.to ?? "…"}` : undefined} />
      <form className="card api-form" method="get">
        <div className="field"><label htmlFor="sample">{T(lang, "رقم العينة", "Sample number")}</label><input id="sample" name="sample" defaultValue={sp.sample ?? ""} dir="ltr" /></div>
        <div className="field"><label htmlFor="from">{T(lang, "من (UTC)", "From (UTC)")}</label><input id="from" name="from" type="date" defaultValue={sp.from ?? ""} /></div>
        <div className="field"><label htmlFor="to">{T(lang, "إلى (UTC)", "To (UTC)")}</label><input id="to" name="to" type="date" defaultValue={sp.to ?? ""} /></div>
        <div className="field"><label><input type="checkbox" name="exceptions" value="1" defaultChecked={sp.exceptions === "1"} /> {T(lang, "الاستثناءات فقط (ختم غير سليم، رمز حالة، أو تسليم غير مقرّ)", "Exceptions only (seal not intact, condition code, or handover not acknowledged)")}</label></div>
        <button className="btn primary" type="submit">{T(lang, "تطبيق", "Apply")}</button>
      </form>
      {(error || ackErr) && <ErrorState text={T(lang, "تعذر توليد التقرير. رمز التتبع مسجّل.", "Could not build the report. The error is logged.")} />}
      {overLimit && <ErrorState text={T(lang, `تجاوز التقرير حد ${ROW_LIMIT} سجلاً. ضيّق المرشحات.`, `The report exceeds ${ROW_LIMIT} rows. Narrow the filters.`)} />}
      <Section title={T(lang, "النتائج", "Results")}>
        <p><a className="btn" href={href} download="custody-report.csv">{T(lang, "تصدير CSV", "Export CSV")}</a></p>
        <Table
          head={[T(lang, "رقم العينة", "Sample"), T(lang, "النوع", "Type"), T(lang, "الوقت (UTC)", "Time (UTC)"), T(lang, "الختم", "Seal"), T(lang, "الرمز", "Code"), T(lang, "الإقرار", "Acknowledged")]}
          rows={filtered.map((r) => [sn(r), r.event_type, fmtDateTime(r.event_at_utc, lang), r.seal_status ?? "—", r.condition_code ?? "—", ackCell(r)])}
          empty={T(lang, "لا توجد أحداث حيازة مطابقة لمعايير التقرير المختارة.", "No custody events match the report criteria.")}
        />
      </Section>
    </Frame>
  );
}
