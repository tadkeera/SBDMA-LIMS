import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { fmtDate } from "@/lib/w1/format";

// PG-SMP-ACCESSION. Screening checklist and status change. The server enforces the transition rules and the acceptance blockers.
export default async function AccessionPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/accession");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const { data: list, error } = await supa
    .from("samples")
    .select("id, sample_no, status, version, type, batch_id, request_id, batches(expiry_date)")
    .in("status", ["Received", "Under_Accession", "Accepted"])  // Accepted is listed so Accepted -> Registered is reachable in the UI (2C-4b)
    .order("created_at")
    .limit(200);
  const sel = (list ?? []).find((s) => s.id === id);
  let containers: { quantity: number; seal_status: string | null }[] = [];
  let reqStatus: string | null = null;
  if (sel) {
    const [c, r] = await Promise.all([
      supa.from("sample_containers").select("quantity, seal_status").eq("sample_id", sel.id),
      supa.from("test_requests").select("status").eq("id", sel.request_id).maybeSingle(),
    ]);
    containers = (c.data ?? []) as typeof containers;
    reqStatus = r.data?.status ?? null;
  }
  const batch = sel ? ((Array.isArray(sel.batches) ? sel.batches[0] : sel.batches) as { expiry_date: string } | null) : null;
  const expired = !!batch?.expiry_date && batch.expiry_date < new Date().toISOString().slice(0, 10);
  const checks = sel
    ? [
        [T(lang, "اكتمال الطلب (مرسل)", "Request complete (submitted)"), reqStatus === "Submitted" || reqStatus === "Received"],
        [T(lang, "عبوة واحدة صالحة على الأقل", "At least one valid container"), containers.some((c) => Number(c.quantity) > 0)],
        [T(lang, "الكمية أكبر من صفر", "Quantity above zero"), containers.every((c) => Number(c.quantity) > 0)],
        [T(lang, "التشغيلة غير منتهية الصلاحية", "Batch not expired"), !expired],
        [T(lang, "سلامة الختم (غير مكسور)", "Seal intact"), containers.every((c) => (c.seal_status ?? "").toUpperCase() !== "SEAL_BROKEN")],
      ]
    : [];
  return (
    <Frame g={g}>
      {error && <ErrorState text={T(lang, "تعذر تحميل العينات.", "Could not load samples.")} />}
      <Section title={T(lang, "عينات بانتظار القبول", "Samples awaiting accession")}>
        <Table
          head={[T(lang, "رقم العينة", "Sample"), T(lang, "الحالة", "Status"), T(lang, "النوع", "Type"), T(lang, "إجراء", "Action")]}
          rows={(list ?? []).map((s) => [
            <code key="n" dir="ltr">{s.sample_no}</code>, <Badge key="b">{s.status}</Badge>, s.type ?? "—",
            <Link key="l" href={`/${lang}/smp/accession?id=${s.id}`}>{T(lang, "فتح", "Open")}</Link>,
          ])}
          empty={T(lang, "لا توجد عينات بانتظار الفرز والقبول حالياً.", "No samples are waiting for screening and accession.")}
        />
      </Section>
      {sel && (
        <>
          <Section title={`${T(lang, "قائمة التحقق المبدئية", "Preliminary checklist")} · ${sel.sample_no}`}>
            <ul>
              {checks.map(([label, ok], i) => (
                <li key={i}>{ok ? "✔" : "✖"} {label as string}</li>
              ))}
            </ul>
            {expired && <p className="state card alert">{T(lang, `التشغيلة منتهية الصلاحية (${fmtDate(batch?.expiry_date, lang)}): لا يمكن القبول.`, `The batch expired (${batch?.expiry_date}): acceptance is blocked.`)}</p>}
          </Section>
          <Section title={T(lang, "تغيير الحالة", "Change status")}>
            <ApiForm
              lang={lang}
              endpoint={`/api/v1/samples/${sel.id}/status`}
              hidden={{ expected_version: Number(sel.version) }}
              disabled={!user?.roles.some((r) => ["RECEPTION_OFFICER", "DEPT_MANAGER"].includes(r))}
              disabledReason={T(lang, "القبول والفرز لموظف الاستقبال أو مدير القسم.", "Screening and acceptance are for reception or the department manager.")}
              submitLabel={T(lang, "تطبيق الحالة", "Apply status")}
              successHref={`/${lang}/smp/accession`}
              fields={[
                {
                  name: "to", label: T(lang, "الحالة الجديدة", "New status"), type: "select", required: true,
                  options: sel.status === "Received"
                    ? [{ value: "Under_Accession", label: "Under_Accession" }, { value: "Accepted", label: "Accepted" }]
                    : [{ value: "Accepted", label: "Accepted" }, { value: "Registered", label: "Registered" }],
                },
                { name: "reason", label: T(lang, "ملاحظة (اختيارية)", "Note (optional)"), type: "textarea" },
              ]}
            />
            <p className="small muted">
              {T(lang, "الرفض والتعليق يتمان من صفحة الرفض والتعليق. القبول يمنع إذا كانت هناك عوائق (AT-02).", "Rejection and hold are done on the rejection page. Acceptance is blocked when blockers exist (AT-02).")}
            </p>
          </Section>
        </>
      )}
      {!sel && (list ?? []).length === 0 && <Empty text={T(lang, "اختر عينة من القائمة.", "Choose a sample from the list.")} />}
    </Frame>
  );
}
