import Link from "next/link";
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section, Empty, Badge } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { SPEC_ERR, type Spec, type SpecVersion, type RegLink, type Ref, dash } from "@/lib/w1/spec";

// PG-TST-SPEC-VERSIONS (M06, Station 3C-1). AT-16: approval is refused without an Approved regulatory link (server-side, migration 0032).
export default async function SpecVersionsPage({ searchParams }: { searchParams: Promise<{ spec?: string }> }) {
  const sp = await searchParams;
  const g = await guard("/tst/spec-versions");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canManage = hasRole(user, "QA_OFFICER");
  const canApprove = hasRole(user, "QA_OFFICER");
  const specId = sp.spec ?? "";
  const specs = await apiGet<Spec[]>("/api/v1/wf3/specifications");
  const spec = specs.ok ? specs.data.find((s) => s.id === specId) : undefined;
  if (!specId) return <Frame g={g}><Empty text={T(lang, "اختر مواصفة من قائمة المواصفات أولاً.", "Choose a specification from the specification list first.")} /></Frame>;
  const vers = await apiGet<SpecVersion[]>(`/api/v1/wf3/specifications/${specId}/versions`);
  const links = await apiGet<RegLink[]>(`/api/v1/wf3/specifications/${specId}/regulatory-links`);
  const refs = await apiGet<Ref[]>("/api/v1/wf3/regulatory-references");
  const refLabel = (r: Ref) => [r.document_ref, r.monograph_ref, r.section_ref].filter(Boolean).join(" · ") || r.id;
  return (
    <Frame g={g}>
      <p><Link href={`/${lang}/tst/specs`}>{T(lang, "← قائمة المواصفات", "← Specification list")}</Link></p>
      <h2>{spec ? <><code dir="ltr">{spec.code}</code> — {dash(spec.source_standard)}</> : T(lang, "المواصفة", "Specification")}</h2>
      {!vers.ok ? <ErrorState text={SPEC_ERR(lang, T(lang, "إصدارات المواصفة", "the specification versions"), vers.code)} /> : (
        <Table
          head={[T(lang, "الإصدار", "Version"), T(lang, "ساري من", "Effective from"), T(lang, "ساري حتى", "Effective to"),
            T(lang, "الحالة", "Status"), T(lang, "الحدود", "Limits"), ""]}
          rows={vers.data.map((v) => [
            <code key="v" dir="ltr">{v.version_label}</code>, <span key="f" dir="ltr">{dash(v.effective_from)}</span>,
            <span key="t" dir="ltr">{dash(v.effective_to)}</span>,
            v.is_approved ? <Badge key="s" tone="ok">{T(lang, "معتمد ومجمّد", "Approved, locked")}</Badge> : <Badge key="s" tone="warn">{T(lang, "مسودة", "Draft")}</Badge>,
            String(v.limit_count),
            <Link key="l" href={`/${lang}/spec/limits?version=${v.id}&spec=${specId}`}>{T(lang, "الحدود", "Limits")}</Link>,
          ])}
          empty={T(lang, "لا توجد إصدارات لهذه المواصفة بعد.", "No versions exist for this specification yet.")} />
      )}
      {canManage && (
        <Section title={T(lang, "إنشاء إصدار جديد (مسودة)", "Create a new version (draft)")}>
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/specifications/${specId}/versions`} submitLabel={T(lang, "إنشاء الإصدار", "Create version")} refreshOnSuccess
            fields={[
              { name: "version_label", label: T(lang, "رقم الإصدار", "Version label"), type: "text", required: true, dir: "ltr" },
              { name: "effective_from", label: T(lang, "ساري من (UTC)", "Effective from (UTC)"), type: "date" },
              { name: "effective_to", label: T(lang, "ساري حتى (UTC)", "Effective to (UTC)"), type: "date", hint: T(lang, "يجب أن يكون بعد تاريخ البداية أو مساوياً له.", "Must be on or after the start date.") },
            ]} />
        </Section>
      )}
      <Section title={T(lang, "المراجع التنظيمية المرتبطة", "Linked regulatory references")}>
        {!links.ok ? <ErrorState text={SPEC_ERR(lang, T(lang, "الروابط التنظيمية", "the regulatory links"), links.code)} /> : (
          <Table
            head={[T(lang, "المرجع", "Reference"), T(lang, "حالة الربط", "Link status"), T(lang, "اعتمده", "Approved by")]}
            rows={links.data.map((l) => [
              <code key="r" dir="ltr">{dash(l.document_ref)}</code>,
              l.approval_status === "Approved" ? <Badge key="s" tone="ok">{T(lang, "معتمد", "Approved")}</Badge> : <Badge key="s" tone="warn">{T(lang, "معلّق", "Pending")}</Badge>,
              dash(l.approved_by),
            ])}
            empty={T(lang, "لا توجد مراجع تنظيمية مرتبطة. لن يُقبل اعتماد أي إصدار قبل ربط مرجع معتمد (AT-16).", "No regulatory reference is linked. No version can be approved until an approved reference is linked (AT-16).")} />
        )}
        {canManage && refs.ok && refs.data.length > 0 && (
          <ApiForm lang={lang} endpoint={`/api/v1/wf3/specifications/${specId}/regulatory-links`} submitLabel={T(lang, "ربط المرجع", "Link reference")} refreshOnSuccess
            fields={[
              { name: "reference_id", label: T(lang, "المرجع التنظيمي", "Regulatory reference"), type: "select", required: true,
                options: refs.data.map((r) => ({ value: r.id, label: refLabel(r) })) },
              { name: "approval_status", label: T(lang, "حالة الربط", "Link status"), type: "select", required: true,
                options: [{ value: "Approved", label: T(lang, "معتمد", "Approved") }, { value: "Pending", label: T(lang, "معلّق", "Pending") }] },
            ]} />
        )}
        {canManage && refs.ok && refs.data.length === 0 && <Empty text={T(lang, "لا توجد مراجع تنظيمية مسجّلة في النظام بعد.", "No regulatory references are registered in the system yet.")} />}
      </Section>
      {canApprove && vers.ok && vers.data.filter((v) => !v.is_approved).length > 0 && (
        <Section title={T(lang, "اعتماد إصدار", "Approve a version")}>
          {vers.data.filter((v) => !v.is_approved).map((v) => (
            <details key={v.id} className="card">
              <summary><code dir="ltr">{v.version_label}</code></summary>
              <ApiForm lang={lang} endpoint={`/api/v1/wf3/spec-versions/${v.id}/approve`} submitLabel={T(lang, "اعتماد الإصدار", "Approve version")} refreshOnSuccess
                fields={[{ name: "reason", label: T(lang, "سبب الاعتماد", "Reason for approval"), type: "text", required: true }]} />
            </details>
          ))}
        </Section>
      )}
      {!canApprove && <Empty text={T(lang, "الاعتماد لمسؤول ضمان الجودة بتفويض.", "Approval is reserved for the QA officer under delegation.")} />}
    </Frame>
  );
}
