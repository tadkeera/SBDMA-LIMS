import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-SOP (M05). Shows which method version is linked to an SOP document. Linking and approving SOPs need a write route (GAP-2C3-SOP-LINK).
// Uploading the SOP file uses POST /api/v1/evidence (kind SOP, QA_OFFICER).
export default async function SopPage() {
  const g = await guard("/tst/sop");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/method-versions");
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الربط (${r.code}).`, `Could not load the link (${r.code}).`)} /> : (
        <Table head={[T(lang, "إصدار الطريقة", "Method version"), T(lang, "حالة الإصدار", "Version status"), T(lang, "SOP مرتبط", "Linked SOP")]}
          rows={rowsOf(r).map((v) => [String(v.version_label), String(v.approval_status),
            <Badge key="s" tone={v.sop_document_id ? "ok" : "warn"}>{v.sop_document_id ? T(lang, "مرتبط", "Linked") : T(lang, "غير مرتبط", "Not linked")}</Badge>])}
          empty={T(lang, "لا توجد إصدارات طرق.", "No method versions.")} />
      )}
      <p className="small muted">{T(lang, "ربط SOP واعتماده غير متاحين بعد (GAP-2C3-SOP-LINK). لا يُسنَد فحص إلا بطريقة لها SOP معتمد وفق المواصفة.", "Linking and approving an SOP are not available yet (GAP-2C3-SOP-LINK).")}</p>
    </Frame>
  );
}
