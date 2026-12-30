import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { LES_ERR, OWNER_LABEL, UUID_RE, type ElnEntry } from "@/lib/w1/les";

// PG-LES-STEPS (M10, Station 3C-3). Steps are recorded in order by the DB (STEP_EXISTS, NOT_ASSIGNED). ANALYST writes; others read.
export default async function StepsPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/les/steps");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const run = sp.run ?? "";
  if (!UUID_RE.test(run)) {
    return <Frame g={g}><Empty text={T(lang, "اختر تشغيلاً من «مساحة تنفيذ التشغيل» أولاً.", "Choose a run from the run workspace first.")} /></Frame>;
  }
  const canWrite = hasRole(user, "ANALYST");
  const eln = await apiGet<ElnEntry[]>(`/api/v1/wf3/runs/${run}/eln`);
  const steps = eln.ok ? eln.data.flatMap((e) => e.steps.map((s) => ({ ...s, entry: e }))) : [];
  return (
    <Frame g={g}>
      <p><Link href={`/les/run`}>{T(lang, "← مساحة تنفيذ التشغيل", "← Run workspace")}</Link></p>
      <p role="note" className="card">{lang === "ar" ? OWNER_LABEL.ar : OWNER_LABEL.en}</p>
      {!eln.ok ? <ErrorState text={LES_ERR(lang, T(lang, "الخطوات", "the steps"), eln.code)} /> : (
        <Table
          head={[T(lang, "الخطوة", "Step"), T(lang, "المحتوى", "Content"), T(lang, "سُجّلت", "Recorded"), T(lang, "حالة الإدخال", "Entry status")]}
          rows={steps.map((s) => [
            <code key="n" dir="ltr">{s.step_no}</code>,
            s.content,
            <span key="t" dir="ltr">{s.recorded_at}</span>,
            s.entry.status ?? "—",
          ])}
          empty={T(lang, "لم تُسجَّل أي خطوة لهذا التشغيل بعد.", "No steps are recorded for this run yet.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل خطوة", "Record a step")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/eln/steps" hidden={{ run_id: run }} submitLabel={T(lang, "تسجيل الخطوة", "Record step")} refreshOnSuccess
            fields={[
              { name: "step_no", label: T(lang, "رقم الخطوة", "Step number"), type: "number", required: true, dir: "ltr" },
              { name: "content", label: T(lang, "المحتوى", "Content"), type: "textarea", required: true },
            ]} />
        </Section>
      )}
      {!canWrite && <Empty text={T(lang, "عرض فقط لدورك.", "View only for your role.")} />}
    </Frame>
  );
}
