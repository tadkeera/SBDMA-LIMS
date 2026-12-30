import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { optionLists, toOpts, SEAL_STATUSES } from "@/lib/w1/options";

// PG-SMP-INTAKE. Reception receives samples against a Submitted request. Duplicate intake needs a justification (AT-01/AT-02).
export default async function IntakePage({ searchParams }: { searchParams: Promise<{ request?: string }> }) {
  const g = await guard("/smp/intake");
  const { lang, user } = g;
  const { request } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [reqs, opts] = await Promise.all([
    supa.from("test_requests").select("id, request_no, reason, version, status").eq("status", "Submitted").order("created_at").limit(200),
    optionLists(supa),
  ]);
  const canReceive = user?.roles.includes("RECEPTION_OFFICER") ?? false;
  const selected = (reqs.data ?? []).find((r) => r.id === request);
  const productOpts = toOpts(opts.products as Record<string, unknown>[], "id", (r) => `${r.code} · ${r.name}`);
  const batchOpts = toOpts(opts.batches as Record<string, unknown>[], "id", (r) => `${r.batch_no} (${T(lang, "صلاحية", "expiry")} ${r.expiry_date ?? "—"})`);
  const unitOpts = toOpts(opts.units as Record<string, unknown>[], "code", (r) => `${r.code} · ${r.name}`);
  const locOpts = toOpts(opts.locations as Record<string, unknown>[], "id", (r) => `${r.code} · ${r.type ?? ""}`);
  return (
    <Frame g={g}>
      {reqs.error && <ErrorState text={T(lang, "تعذر تحميل الطلبات المرسلة.", "Could not load submitted requests.")} />}
      <Section title={T(lang, "الطلبات المرسلة بانتظار الاستلام", "Submitted requests awaiting intake")}>
        <Table
          head={[T(lang, "رقم الطلب", "Request"), T(lang, "السبب", "Reason"), T(lang, "إجراء", "Action")]}
          rows={(reqs.data ?? []).map((r) => [
            <code key="n" dir="ltr">{r.request_no}</code>, r.reason, <Link key="l" href={`/${lang}/smp/intake?request=${r.id}`}>{T(lang, "اختيار", "Select")}</Link>,
          ])}
          empty={T(lang, "لا توجد طلبات مرسلة جاهزة للاستلام.", "No submitted requests are ready for intake.")}
        />
      </Section>
      {selected && (
        <Section title={`${T(lang, "استلام للطلب", "Intake for request")} ${selected.request_no}`}>
          {!canReceive && <p className="state card muted">{T(lang, "عرض فقط: الاستلام لموظف الاستقبال.", "View only: intake is for reception officers.")}</p>}
          <ApiForm
            lang={lang}
            endpoint={`/api/v1/requests/${selected.id}/receive`}
            disabled={!canReceive}
            disabledReason={T(lang, "عرض فقط.", "View only.")}
            submitLabel={T(lang, "تسجيل الاستلام", "Record intake")}
            successHref={`/${lang}/smp/accession`}
            fields={[
              { name: "type", label: T(lang, "نوع العينة", "Sample type"), required: true },
              { name: "product_id", label: T(lang, "المنتج", "Product"), type: "select", required: true, options: productOpts },
              { name: "batch_id", label: T(lang, "التشغيلة", "Batch"), type: "select", required: true, options: batchOpts },
              { name: "quantity", label: T(lang, "الكمية (أكبر من صفر)", "Quantity (greater than zero)"), type: "number", required: true, min: 0, step: "any" },
              { name: "unit_code", label: T(lang, "الوحدة", "Unit"), type: "select", required: true, options: unitOpts },
              { name: "seal_status", label: T(lang, "حالة الختم (مؤقتة بانتظار المختبر)", "Seal condition (provisional, pending lab)"), type: "select", required: true, options: SEAL_STATUSES },
              { name: "location_id", label: T(lang, "موقع الحفظ الأولي", "Initial storage location"), type: "select", required: true, options: locOpts },
              { name: "duplicate_justification", label: T(lang, "مبرر التكرار (إن وُجد تكرار)", "Duplicate justification (if duplicate)"), type: "textarea" },
              { name: "notes", label: T(lang, "ملاحظات", "Notes"), type: "textarea" },
            ]}
            hidden={{}}
          />
          <p className="small muted">{T(lang, "تسجيل الاستلام يُنشئ العينة ويسجل أول حدث في سلسلة الحيازة.", "Intake creates the sample and records the first custody event.")}</p>
        </Section>
      )}
      {!selected && (reqs.data ?? []).length === 0 && <Empty text={T(lang, "اختر طلباً مرسلاً من القائمة أعلاه.", "Choose a submitted request above.")} />}
    </Frame>
  );
}
