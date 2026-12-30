import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";

// PG-TST-METHODS (M05). No methods table exists in the database yet (GAP-2C3-METHOD-MASTER). This screen groups the method versions by method.
export default async function MethodsPage() {
  const g = await guard("/tst/methods");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const r = await apiGet<Record<string, unknown>[]>("/api/v1/method-versions");
  const groups = new Map<string, { total: number; effective: number }>();
  for (const v of rowsOf(r)) {
    const k = String(v.method_id);
    const cur = groups.get(k) ?? { total: 0, effective: 0 };
    cur.total += 1;
    if (v.approval_status === "Effective") cur.effective += 1;
    groups.set(k, cur);
  }
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الطرق (${r.code}).`, `Could not load methods (${r.code}).`)} /> : (
        <Table head={[T(lang, "معرّف الطريقة", "Method ID"), T(lang, "عدد الإصدارات", "Versions"), T(lang, "الإصدارات الفعّالة", "Effective versions")]}
          rows={[...groups.entries()].map(([k, v]) => [<code key="k" dir="ltr">{k.slice(0, 8)}…</code>, String(v.total), String(v.effective)])}
          empty={T(lang, "لا توجد طرق مسجلة بعد.", "No methods are registered yet.")} />
      )}
      <p className="small muted">{T(lang, "إنشاء الطرق وتعديلها غير متاح بعد: لا يوجد جدول للطرق في قاعدة البيانات (GAP-2C3-METHOD-MASTER).", "Creating and editing methods is not available yet: there is no methods table in the database (GAP-2C3-METHOD-MASTER).")}</p>
    </Frame>
  );
}
