import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T, hasRole } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { optionLists, toOpts } from "@/lib/w1/options";

// PG-SMP-ALIQUOTS. Split a parent sample. The server checks quantity, unit and the remaining amount (AT-02, guard_create_partitions).
export default async function AliquotsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/aliquots");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [parents, opts] = await Promise.all([
    supa.from("samples").select("id, sample_no, status, version").in("status", ["Received", "Under_Accession", "Accepted", "Registered"]).order("created_at").limit(200),
    optionLists(supa),
  ]);
  const parent = (parents.data ?? []).find((p) => p.id === id);
  let rows: { child_sample_id: string; quantity: number; purpose: string | null }[] = [];
  let remaining: number | null = null;
  if (parent) {
    const [a, c] = await Promise.all([
      supa.from("sample_aliquots").select("child_sample_id, quantity, purpose").eq("parent_sample_id", parent.id),
      supa.from("sample_containers").select("quantity").eq("sample_id", parent.id),
    ]);
    rows = (a.data ?? []) as typeof rows;
    const total = (c.data ?? []).reduce((acc, r) => acc + Number(r.quantity ?? 0), 0);
    const used = rows.reduce((acc, r) => acc + Number(r.quantity ?? 0), 0);
    remaining = total - used;
  }
  const unitOpts = toOpts(opts.units as Record<string, unknown>[], "code", (r) => `${r.code} · ${r.name}`);
  const canSplit = hasRole(user, "RECEPTION_OFFICER", "ANALYST");
  return (
    <Frame g={g}>
      {parents.error && <ErrorState text={T(lang, "تعذر تحميل العينات.", "Could not load samples.")} />}
      <Section title={T(lang, "اختيار العينة الأم", "Choose the parent sample")}>
        <Table
          head={[T(lang, "رقم العينة", "Sample"), T(lang, "الحالة", "Status"), T(lang, "إجراء", "Action")]}
          rows={(parents.data ?? []).map((p) => [<code key="n" dir="ltr">{p.sample_no}</code>, p.status, <Link key="l" href={`/${lang}/smp/aliquots?id=${p.id}`}>{T(lang, "اختيار", "Select")}</Link>])}
          empty={T(lang, "لا توجد عينات قابلة للتقسيم.", "No samples can be split.")}
        />
      </Section>
      {parent ? (
        <>
          <Section title={`${T(lang, "العينات الفرعية", "Aliquots")} · ${parent.sample_no}`}>
            <p className="small">{T(lang, "الكمية المتبقية التقريبية", "Approximate remaining quantity")}: <strong>{remaining === null ? "—" : remaining}</strong></p>
            <Table
              head={[T(lang, "العينة الفرعية", "Child sample"), T(lang, "الكمية", "Quantity"), T(lang, "الغرض", "Purpose")]}
              rows={rows.map((r) => [<code key="c" dir="ltr">{r.child_sample_id.slice(0, 8)}</code>, r.quantity, r.purpose ?? "—"])}
              empty={T(lang, "لم يتم تقسيم هذه العينة إلى عينات فرعية بعد.", "This sample has not been split into aliquots yet.")}
            />
          </Section>
          <Section title={T(lang, "إنشاء عينة فرعية", "Create an aliquot")}>
            <ApiForm
              lang={lang}
              endpoint={`/api/v1/samples/${parent.id}/aliquots`}
              hidden={{ expected_version: Number(parent.version) }}
              disabled={!canSplit}
              disabledReason={T(lang, "التقسيم لموظف الاستقبال أو المحلل المسؤول.", "Splitting is for reception or the custodian analyst.")}
              submitLabel={T(lang, "إنشاء العينة الفرعية", "Create aliquot")}
              fields={[
                { name: "quantity", label: T(lang, "الكمية (أكبر من صفر)", "Quantity (greater than zero)"), type: "number", required: true, min: 0, step: "any" },
                { name: "unit_code", label: T(lang, "الوحدة (مطابقة لوحدة العينة الأم)", "Unit (must match the parent unit)"), type: "select", required: true, options: unitOpts },
                { name: "purpose", label: T(lang, "الغرض", "Purpose"), type: "text" },
              ]}
            />
          </Section>
        </>
      ) : (
        (parents.data ?? []).length > 0 ? null : <Empty text={T(lang, "لا توجد عينات.", "No samples.")} />
      )}
    </Frame>
  );
}
