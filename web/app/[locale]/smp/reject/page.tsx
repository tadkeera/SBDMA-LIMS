import Link from "next/link";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { guard, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";

// PG-SMP-REJECT. Reject or hold a sample. A reason of at least 10 characters is required (server rule).
export default async function RejectPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/smp/reject");
  const { lang, user } = g;
  const { id } = await searchParams;
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const supa = await createSupabaseServerClient();
  const [list, sel] = await Promise.all([
    supa.from("samples").select("id, sample_no, status, version").in("status", ["Rejected", "On_Hold", "OOS_Hold", "Received", "Under_Accession", "Accepted", "Registered"]).order("created_at", { ascending: false }).limit(200),
    id ? supa.from("samples").select("id, sample_no, status, version").eq("id", id).maybeSingle() : Promise.resolve({ data: null, error: null }),
  ]);
  const canAct = user?.roles.some((r) => r === "RECEPTION_OFFICER" || r === "QA_OFFICER") ?? false;
  const current = sel.data;
  const closed = current && ["Approved", "CoA_Issued"].includes(current.status);
  return (
    <Frame g={g}>
      {list.error && <ErrorState text={T(lang, "تعذر تحميل العينات.", "Could not load samples.")} />}
      <Section title={T(lang, "العينات المرفوضة والمعلقة", "Rejected and held samples")}>
        <Table
          head={[T(lang, "رقم العينة", "Sample"), T(lang, "الحالة", "Status"), T(lang, "إجراء", "Action")]}
          rows={(list.data ?? []).filter((s) => ["Rejected", "On_Hold", "OOS_Hold"].includes(s.status)).map((s) => [
            <code key="n" dir="ltr">{s.sample_no}</code>, <Badge key="b" tone={s.status === "Rejected" ? "bad" : "warn"}>{s.status}</Badge>,
            <Link key="l" href={`/${lang}/smp/reject?id=${s.id}`}>{T(lang, "فتح", "Open")}</Link>,
          ])}
          empty={T(lang, "لا توجد عينات مرفوضة أو معلّقة حالياً.", "No samples are rejected or held right now.")}
        />
      </Section>
      {current && (
        <Section title={`${T(lang, "قرار الرفض أو التعليق", "Rejection or hold decision")} · ${current.sample_no}`}>
          {closed ? (
            <p className="state card alert">{T(lang, "لا يمكن رفض عينة وصلت لمرحلة الاعتماد أو إصدار الشهادة.", "A sample that reached approval or certificate issue cannot be rejected.")}</p>
          ) : (
            <ApiForm
              lang={lang}
              endpoint={`/api/v1/samples/${current.id}/status`}
              hidden={{ expected_version: Number(current.version) }}
              disabled={!canAct}
              disabledReason={T(lang, "الرفض والتعليق لموظف الاستقبال أو QA.", "Rejection and hold are for reception or QA.")}
              submitLabel={T(lang, "تسجيل القرار", "Record decision")}
              fields={[
                { name: "to", label: T(lang, "القرار", "Decision"), type: "select", required: true, options: [{ value: "Rejected", label: "Rejected" }, { value: "On_Hold", label: "On_Hold" }] },
                { name: "reason", label: T(lang, "السبب (10 أحرف على الأقل، إلزامي)", "Reason (at least 10 characters, required)"), type: "textarea", required: true, minLength: 10 },
              ]}
            />
          )}
          <p className="small muted">{T(lang, "فك التعليق بسبب موثق غير مبني بعد في هذا الإصدار.", "Releasing a hold with a documented reason is not built in this release.")}</p>
        </Section>
      )}
    </Frame>
  );
}
