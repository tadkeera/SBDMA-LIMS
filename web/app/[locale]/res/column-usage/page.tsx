import { guard, T } from "@/lib/w1/core";
import { Frame, Empty, Section } from "@/lib/w1/ui";

// PG-RES-COLUMN-USAGE (M07). No column-usage table exists in the database (GAP-2C3-COLUMN-USAGE-TABLE). Nothing is recorded from this screen.
export default async function ColumnUsagePage() {
  const g = await guard("/res/column-usage");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  return (
    <Frame g={g}>
      <Empty text={T(lang, "سجل استخدام الأعمدة غير متاح بعد.", "The column usage log is not available yet.")} />
      <Section title={T(lang, "الحالة", "Status")}>
        <p className="small muted">{T(lang, "تسجيل استخدام العمود المرتبط بالتشغيلات يحتاج جدولاً لم يُبنَ بعد (GAP-2C3-COLUMN-USAGE-TABLE).", "Recording column usage linked to runs needs a table that is not built yet (GAP-2C3-COLUMN-USAGE-TABLE).")}</p>
      </Section>
    </Frame>
  );
}
