import { guard, T } from "@/lib/w1/core";
import { Frame, Empty, Section } from "@/lib/w1/ui";

// PG-RES-QUAL (M07). No qualification table (IQ/OQ/PQ records) exists in the database (GAP-2C3-QUAL-TABLE). The calibration status is on PG-RES-CAL-SCHED.
export default async function QualPage() {
  const g = await guard("/res/qual");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  return (
    <Frame g={g}>
      <Empty text={T(lang, "سجلات التأهيل غير متاحة بعد.", "Qualification records are not available yet.")} />
      <Section title={T(lang, "الحالة", "Status")}>
        <p className="small muted">{T(lang, "رفع سجلات التأهيل واعتمادها يحتاج جدولاً لم يُبنَ بعد (GAP-2C3-QUAL-TABLE). للمعايرة انظر PG-RES-CAL-SCHED.", "Uploading and approving qualification records needs a table that is not built yet (GAP-2C3-QUAL-TABLE). For calibration see PG-RES-CAL-SCHED.")}</p>
      </Section>
    </Frame>
  );
}
