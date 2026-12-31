// PG-STB-PROTOCOLS (M09, 3C-5). Stability protocols. QA_OFFICER / DEPT_MANAGER create; QA_OFFICER approves (DB rule, DEC-79 gap: AUTH_APPROVER not allowed by 0030).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbProtocol, STB_NOTE, STUDY_TYPES, stbLabel } from "@/lib/w1/stb";

export default async function Page() {
  const g = await guard("/stb/protocols");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canCreate = hasRole(user, "QA_OFFICER", "DEPT_MANAGER");
  const canApprove = hasRole(user, "QA_OFFICER");
  const r = await apiGet<StbProtocol[]>("/api/v1/wf3/stability/protocols");
  return (
    <Frame g={g}>
      <Section title={T(lang, "بروتوكولات الثباتية", "Stability protocols")}>
        {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل البروتوكولات. (${r.code})`, `Could not load protocols. (${r.code})`)} /> : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "العنوان", "Title"), T(lang, "النوع", "Type"), T(lang, "الإصدار", "Version"), T(lang, "الحالة", "Status"), T(lang, "الدراسات", "Studies"), canApprove ? T(lang, "اعتماد", "Approve") : ""]}
            rows={r.data.map((p) => [
              <code key="c" dir="ltr">{p.protocol_code}</code>, p.title, p.study_type ?? "—", p.version_label ?? "—", stbLabel(p.status), String(p.study_count),
              canApprove && (p.status === "Draft" || p.status === "Under_Review") ? (
                <ApiForm key="a" lang={lang} endpoint={`/api/v1/wf3/stability/protocols/${p.id}/approve`} submitLabel={T(lang, "اعتماد", "Approve")} refreshOnSuccess
                  fields={[{ name: "reason", label: T(lang, "السبب", "Reason"), type: "text", required: true }]} />
              ) : null,
            ])}
            empty={T(lang, "لا توجد بروتوكولات بعد.", "No protocols yet.")} />
        )}
      </Section>
      {canCreate && (
        <Section title={T(lang, "بروتوكول جديد", "New protocol")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/stability/protocols" submitLabel={T(lang, "إنشاء", "Create")} refreshOnSuccess
            fields={[
              { name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr" },
              { name: "title", label: T(lang, "العنوان", "Title"), type: "text", required: true },
              { name: "study_type", label: T(lang, "نوع الدراسة", "Study type"), type: "select", required: true, options: STUDY_TYPES.map((t) => ({ value: t, label: t.replace(/_/g, " ") })) },
              { name: "version_label", label: T(lang, "رقم الإصدار", "Version label"), type: "text" },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
