// PG-QLT-OOS (M06, 3C-2). Register of OOS cases in the caller's scope (wf_list_oos_cases). Investigation opens from here.
import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, Empty, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { short, dashOr, UUID_RE } from "@/lib/w1/les";
import { capaLabel, QLT_NOTE, CAPA_STATUSES, CAPA_EFF_STATUSES, OOS_PHASES, type OosCase, type InvAction, type CapaAction, type QualityEvent, type CalcVersion, type DeviationRow, type SampleLite, type QcRunRow } from "@/lib/w1/qlt";

const errText = (lang: "ar" | "en", what: string, code: string) =>
  T(lang, `تعذر تحميل ${what}. (${code})`, `Could not load ${what}. (${code})`);
const statusOpts = (vals: readonly string[]) => vals.map((v) => ({ value: v, label: capaLabel(v) }));

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const g = await guard("/qlt/oos");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const isQa = hasRole(user, "QA_OFFICER");
  const oos = await apiGet<OosCase[]>("/api/v1/wf3/oos");
  return (
    <Frame g={g}>
      <Section title={T(lang, "حالات OOS", "OOS cases")}>
        {!oos.ok ? <ErrorState text={errText(lang, T(lang, "حالات OOS", "the OOS cases"), oos.code)} /> : (
          <Table
            head={[T(lang, "المعرّف", "ID"), T(lang, "المرحلة", "Phase"), T(lang, "السبب الجذري", "Root cause"), T(lang, "القرار", "Disposition"), T(lang, "فُتحت", "Opened"), ""]}
            rows={oos.data.map((c) => [
              <code key="i" dir="ltr">{short(c.id)}</code>, dashOr(c.phase), dashOr(c.root_cause), dashOr(c.disposition),
              <span key="t" dir="ltr">{c.created_at}</span>,
              <Link key="l" href={`/qlt/oos-inv?oos=${c.id}`}>{T(lang, "ملف التحقيق", "Investigation file")}</Link>,
            ])}
            empty={T(lang, "لا توجد حالات OOS ضمن نطاقك.", "No OOS cases in your scope.")} />
        )}
      </Section>
      <p role="note">{lang === "ar" ? QLT_NOTE.ar : QLT_NOTE.en}</p>
    </Frame>
  );
}
