import { createSupabaseServerClient } from "@/lib/supabase/server";
import { apiGet, asQuery } from "@/lib/w1/serverApi";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Std21, Table, Empty, ErrorState } from "@/lib/w1/ui";
import { countBy } from "@/lib/w1/aggregate";
import { fmtDateTime } from "@/lib/w1/format";

// PG-DASH-KPI. Shows each indicator with its formula and version. Indicators without an approved formula are marked pending.
export default async function KpiPage() {
  const g = await guard("/dash/kpi");
  const { lang } = g;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [samples, requests, versions] = await Promise.all([
    supa.from("samples").select("status").limit(5000),
    supa.from("test_requests").select("status").limit(5000),
    apiGet<{ code: string; version_no: number; status: string; approved_at: string | null }[]>("/api/v1/wf3/calculation-versions").then(asQuery),
  ]);
  const sCount = countBy((samples.data ?? []) as Record<string, unknown>[], "status");
  const total = (samples.data ?? []).length;
  const rejected = sCount["Rejected"] ?? 0;
  const submitted = ((requests.data ?? []) as { status: string }[]).filter((r) => r.status === "Submitted").length;
  const rejRate = total ? `${((rejected / total) * 100).toFixed(1)}%` : "—";
  return (
    <Frame g={g}>
      <Std21 lang={lang} source="samples, test_requests, calculation_versions" />
      <Section title={T(lang, "المؤشرات", "Indicators")}>
        <Table
          head={[T(lang, "المؤشر", "Indicator"), T(lang, "القيمة", "Value"), T(lang, "الصيغة والحالة", "Formula and status")]}
          rows={[
            [T(lang, "معدل الرفض عند الاستلام", "Rejection rate at receipt"), rejRate, T(lang, "المرفوض ÷ الإجمالي. الصيغة قيد المراجعة (DEC-36)", "Rejected ÷ total. Formula under review (DEC-36)")],
            [T(lang, "طلبات مُرسلة بانتظار الاستلام", "Submitted requests awaiting intake"), submitted, T(lang, "عدد الطلبات بالحالة Submitted", "Count of requests in status Submitted")],
            [T(lang, "زمن الإنجاز TAT حسب المنتج", "TAT by product"), "—", T(lang, "صيغة غير معتمدة بعد", "Formula not approved yet")],
            [T(lang, "نسبة إعادة الاختبار", "Retest rate"), "—", T(lang, "تحتاج بيانات الفحوص والمراجعة وصيغة معتمدة", "Needs test and review data and an approved formula")],
            [T(lang, "إغلاق CAPA في الموعد", "CAPA on-time closure"), "—", T(lang, "تحتاج تعريف حالات الإغلاق المعتمدة", "Needs approved closure statuses")],
          ]}
          empty=""
        />
      </Section>
      <Section title={T(lang, "نسخ الصيغ المعتمدة (calculation_versions)", "Approved formula versions (calculation_versions)")}>
        {versions.error ? (
          <ErrorState text={T(lang, "تعذر تحميل نسخ الصيغ.", "Could not load formula versions.")} />
        ) : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "النسخة", "Version"), T(lang, "الحالة", "Status"), T(lang, "تاريخ الاعتماد", "Approved")]}
            rows={((versions.data ?? []) as { code: string; version_no: number; status: string; approved_at: string | null }[]).map((v) => [
              v.code, v.version_no, v.status, fmtDateTime(v.approved_at, lang),
            ])}
            empty={T(lang, "لا توجد نسخ صيغ بعد.", "No formula versions yet.")}
          />
        )}
      </Section>
      {total === 0 && <Empty text={T(lang, "لا توجد عينات ضمن الفترة لحساب المؤشرات.", "No samples in the period to calculate indicators.")} />}
    </Frame>
  );
}
