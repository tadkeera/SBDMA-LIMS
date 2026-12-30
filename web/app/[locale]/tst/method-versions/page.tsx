import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TST-METHOD-VERSIONS (M05). Read through GET /api/v1/method-versions. Draft creation, approval and stop need write routes that do not exist yet (GAP-2C3-METHOD-VERSION-WRITE).
export default async function MethodVersionsPage() {
  const g = await guard("/tst/method-versions");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/method-versions");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل إصدارات الطرق (${r.code}).`, `Could not load method versions (${r.code}).`)} /> : (
        <Table head={[T(lang, "الإصدار", "Version"), T(lang, "الحالة", "Status"), T(lang, "سريان من", "Effective from"), T(lang, "سريان حتى", "Effective to")]}
          rows={rowsOf(r).map((v) => [
            String(v.version_label),
            <Badge key="s" tone={v.approval_status === "Effective" ? "ok" : v.approval_status === "Draft" ? "warn" : undefined}>{String(v.approval_status)}</Badge>,
            fmtDate(v.effective_from as string | null, lang), fmtDate(v.effective_to as string | null, lang),
          ])}
          empty={T(lang, "لا توجد إصدارات طرق بعد.", "No method versions yet.")} />
      )}
      <p className="small muted">{T(lang, "إنشاء مسودة إصدار واعتماده وإيقافه غير متاحة بعد (GAP-2C3-METHOD-VERSION-WRITE). الاعتماد يبقى لمسؤول الجودة وفق التفويض.", "Creating a draft, approving and stopping a version are not available yet (GAP-2C3-METHOD-VERSION-WRITE). Approval stays with the QA officer under delegation.")}</p>
    </Frame>
  );
}
