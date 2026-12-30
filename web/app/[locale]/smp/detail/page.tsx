import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, blindFor, hasRole } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState, Badge } from "@/lib/w1/ui";
import EvidenceForm from "@/components/w1/EvidenceForm";
import { fmtDateTime } from "@/lib/w1/format";

// PG-SMP-DETAIL. Full sample card with tabs as sections. ANALYST sees blinded data (BR-15).
export default async function DetailPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/detail");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  if (!id) return <Frame g={g}><Empty text={T(lang, "افتح عينة من سجل العينات.", "Open a sample from the register.")} /></Frame>;
  const supa = await createSupabaseServerClient();
  const { data: s, error } = await supa
    .from("samples")
    .select("id, sample_no, status, type, version, created_at, product_id, batch_id, request_id, products(code, name), test_requests(request_no)")
    .eq("id", id)
    .maybeSingle();
  if (error) return <Frame g={g}><ErrorState text={T(lang, "تعذر تحميل بطاقة العينة. رمز التتبع مسجّل.", "Could not load the sample card. The error is logged.")} /></Frame>;
  if (!s) return <Frame g={g}><ErrorState text={T(lang, "العينة غير موجودة أو لا تملك صلاحية عرضها.", "The sample does not exist or you may not view it.")} /></Frame>;
  const [cont, al, asg, cust, mov, ev] = await Promise.all([
    supa.from("sample_containers").select("barcode, quantity, seal_status, unit_id").eq("sample_id", id),
    supa.from("sample_aliquots").select("child_sample_id, quantity, purpose").eq("parent_sample_id", id),
    supa.from("test_assignments").select("id, test_id, analyst_id, instrument_id").eq("sample_id", id),
    supa.from("custody_events").select("id, event_type, event_at_utc, seal_status, condition_code, acknowledged_at").eq("sample_id", id).order("event_at_utc", { ascending: false }).limit(20),
    supa.from("sample_movements").select("id, from, to_location, occurred_at, reason").eq("sample_id", id).order("occurred_at", { ascending: false }).limit(20),
    supa.rpc("wf_list_sample_evidence", { p_sample_id: id }),  // migration 0026: scope in SQL, no table grant (GAP-W1-EVIDENCE-LIST)
  ]);
  const b = blindFor({ ...(s as Record<string, unknown>) }, user) as Record<string, unknown>;
  const pr = (Array.isArray(s.products) ? s.products[0] : s.products) as { code?: string; name?: string } | null;
  const tr = (Array.isArray(s.test_requests) ? s.test_requests[0] : s.test_requests) as { request_no?: string } | null;
  const isAnalyst = hasRole(user, "ANALYST") && !hasRole(user, "RECEPTION_OFFICER", "QA_OFFICER", "DEPT_MANAGER", "LAB_DIRECTOR", "AUDITOR", "TECH_REVIEWER", "AUTH_APPROVER");
  const canEvidence = hasRole(user, "RECEPTION_OFFICER", "QA_OFFICER");
  const nav = (p: string, label: string) => <Link key={p} className="btn" href={`/${lang}${p}?id=${id}`}>{label}</Link>;
  return (
    <Frame g={g}>
      <div className="card">
        <p><strong dir="ltr">{s.sample_no}</strong> · <Badge>{s.status}</Badge> · v{s.version}</p>
        <p className="small">
          {T(lang, "النوع", "Type")}: {s.type ?? "—"} · {T(lang, "المنتج", "Product")}: {isAnalyst ? pr?.code ?? "—" : pr?.name ?? "—"}
          {!isAnalyst && <> · {T(lang, "طلب الفحص", "Request")}: {tr?.request_no ?? "—"}</>}
        </p>
        <p className="small muted">{T(lang, "أُنشئت", "Created")}: {fmtDateTime(s.created_at, lang)}</p>
        <div className="actions" style={{ flexWrap: "wrap", gap: ".5rem" }}>
          {nav("/smp/timeline", T(lang, "الخط الزمني", "Timeline"))}
          {nav("/smp/movement", T(lang, "الحركة", "Movement"))}
          {nav("/smp/aliquots", T(lang, "العينات الفرعية", "Aliquots"))}
          {nav("/smp/qr", T(lang, "الملصق", "Label"))}
          {nav("/smp/coc", T(lang, "سلسلة الحيازة", "Custody"))}
          {nav("/smp/reject", T(lang, "الرفض والتعليق", "Rejection and hold"))}
        </div>
      </div>
      <Section title={T(lang, "العبوات", "Containers")}>
        <Table
          head={[T(lang, "الباركود", "Barcode"), T(lang, "الكمية", "Quantity"), T(lang, "الختم", "Seal"), T(lang, "الوحدة", "Unit")]}
          rows={(cont.data ?? []).map((c) => [<code key="b" dir="ltr">{c.barcode}</code>, c.quantity, c.seal_status ?? "—", <code key="u">{c.unit_id?.slice(0, 8)}</code>])}
          empty={T(lang, "لا توجد عبوات مسجلة.", "No containers recorded.")}
        />
      </Section>
      <Section title={T(lang, "العينات الفرعية", "Aliquots")}>
        <Table
          head={[T(lang, "العينة الفرعية", "Child sample"), T(lang, "الكمية", "Quantity"), T(lang, "الغرض", "Purpose")]}
          rows={(al.data ?? []).map((a) => [<code key="c" dir="ltr">{a.child_sample_id.slice(0, 8)}</code>, a.quantity, a.purpose ?? "—"])}
          empty={T(lang, "لم يتم تقسيم هذه العينة بعد.", "This sample has not been split yet.")}
        />
      </Section>
      <Section title={T(lang, "الفحوصات المسندة", "Assigned tests")}>
        <Table
          head={[T(lang, "الفحص", "Test"), T(lang, "المحلل", "Analyst"), T(lang, "الجهاز", "Instrument")]}
          rows={(asg.data ?? []).map((a) => [<code key="t">{a.test_id?.slice(0, 8)}</code>, isAnalyst ? "—" : <code key="a">{String(a.analyst_id ?? "—").slice(0, 8)}</code>, a.instrument_id ? <code key="i">{a.instrument_id.slice(0, 8)}</code> : "—"])}
          empty={T(lang, "لم تُسند فحوصات بعد.", "No tests are assigned yet.")}
        />
      </Section>
      <Section title={T(lang, "آخر حدثين في سلسلة الحيازة", "Latest custody events")}>
        {cust.error ? <ErrorState text={T(lang, "تعذر تحميل الحيازة.", "Could not load custody.")} /> : (
          <Table
            head={[T(lang, "الوقت (UTC)", "Time (UTC)"), T(lang, "النوع", "Type"), T(lang, "الختم", "Seal"), T(lang, "الإقرار", "Acknowledged")]}
            rows={(cust.data ?? []).slice(0, 2).map((c) => [fmtDateTime(c.event_at_utc, lang), c.event_type, c.seal_status ?? "—", fmtDateTime(c.acknowledged_at, lang)])}
            empty={T(lang, "لا توجد أحداث حيازة مسجلة لهذه العينة.", "No custody events are recorded for this sample.")}
          />
        )}
      </Section>
      <Section title={T(lang, "آخر حركة", "Latest movement")}>
        <Table
          head={[T(lang, "الوقت (UTC)", "Time (UTC)"), T(lang, "السبب", "Reason")]}
          rows={(mov.data ?? []).slice(0, 1).map((m) => [fmtDateTime(m.occurred_at, lang), m.reason ?? "—"])}
          empty={T(lang, "لم تُسجل حركات نقل لهذه العينة بعد.", "No movements are recorded for this sample yet.")}
        />
      </Section>
      <Section title={T(lang, "الوثائق والأدلة (SHA-256)", "Documents and evidence (SHA-256)")}>
        <Table
          head={[T(lang, "العنوان", "Title"), T(lang, "الحالة", "Status"), T(lang, "البصمة SHA-256", "SHA-256"), T(lang, "تاريخ الرفع", "Uploaded")]}
          rows={(ev.data ?? []).map((e: { title?: string; status?: string; content_hash?: string; created_at?: string }) => [
            e.title ?? "—", e.status ?? "—", <code key="h" dir="ltr">{(e.content_hash ?? "").slice(0, 16)}…</code>, fmtDateTime(e.created_at, lang),
          ])}
          empty={ev.error
            ? T(lang, "الأدلة غير متاحة لدورك على هذه العينة.", "Evidence is not available for your role on this sample.")
            : T(lang, "لا توجد أدلة مرفقة.", "No evidence attached.")}
        />
        {canEvidence ? (
          <>
            <h3 className="small">{T(lang, "رفع دليل جديد", "Upload new evidence")}</h3>
            <EvidenceForm lang={lang} sampleId={id} expectedVersion={Number(s.version)} />
          </>
        ) : (
          <p className="small muted">{T(lang, "رفع الأدلة لموظف الاستقبال أو QA.", "Evidence can be uploaded by reception or QA.")}</p>
        )}
      </Section>
      <p className="small muted">{T(lang, "تعديل مسودة العينة قبل الإغلاق غير مبني بعد (لا توجد دالة تعديل).", "Editing a sample draft before closure is not built yet (no edit RPC).")}</p>
      {b && null}
    </Frame>
  );
}
