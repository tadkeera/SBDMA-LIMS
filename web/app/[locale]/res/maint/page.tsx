import { guard, T } from "@/lib/w1/core";
import { Frame, Empty, Section } from "@/lib/w1/ui";

// PG-RES-MAINT (M07). No maintenance work-order table exists in the database (GAP-2C3-MAINT-TABLE). Nothing is shown as recorded, and no order is invented.
export default async function MaintPage() {
  const g = await guard("/res/maint");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  return (
    <Frame g={g}>
      <Empty text={T(lang, "أوامر الصيانة غير متاحة بعد.", "Maintenance work orders are not available yet.")} />
      <Section title={T(lang, "الحالة", "Status")}>
        <p className="small muted">{T(lang, "فتح الأعطال وأوامر الصيانة وإغلاقها يحتاج جدولاً وصلاحيات لم تُبنَ بعد في قاعدة البيانات (GAP-2C3-MAINT-TABLE). لا يُرسل أي بلاغ من هذه الشاشة.", "Opening faults and maintenance work orders, and closing them, needs a table and permissions that are not built in the database yet (GAP-2C3-MAINT-TABLE). This screen sends no report.")}</p>
      </Section>
    </Frame>
  );
}
