import Link from "next/link";
import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import CalibrationForm from "@/components/w1/CalibrationForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-RES-INSTRUMENTS (M07). Register through POST /api/v1/instruments (INSTRUMENT_OFFICER). A new instrument starts as Calibration_Expired until a passing calibration is recorded.
// Changing status by hand needs a route that does not exist yet (GAP-2C3-INSTRUMENT-STATUS).
const tone = (s: unknown) => (s === "Calibration_Expired" || s === "Blocked" || s === "Out_of_Service" ? "bad" : s === "Ready" || s === "Active" ? "ok" : "warn") as "ok" | "warn" | "bad";

export default async function InstrumentsPage() {
  const g = await guard("/res/instruments");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = !!user?.roles.includes("INSTRUMENT_OFFICER");
  const [r, d] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/instruments"), apiGet<Record<string, unknown>[]>("/api/v1/departments")]);
  return (
    <Frame g={g}>
      {!r.ok ? <ErrorState text={T(lang, `تعذر تحميل الأجهزة (${r.code}).`, `Could not load instruments (${r.code}).`)} /> : (
        <Table head={[T(lang, "رمز الجهاز", "Asset code"), T(lang, "الطراز", "Model"), T(lang, "الرقم التسلسلي", "Serial"), T(lang, "الحالة", "Status"), T(lang, "تفاصيل", "Details")]}
          rows={rowsOf(r).map((x) => [<code key="a" dir="ltr">{String(x.asset_code)}</code>, String(x.model ?? "—"), String(x.serial_no ?? "—"),
            <Badge key="s" tone={tone(x.status)}>{String(x.status)}</Badge>,
            <Link key="p" href={`/${lang}/res/profile?id=${String(x.id)}`}>{T(lang, "البطاقة", "Profile")}</Link>])}
          empty={T(lang, "لا توجد أجهزة مسجلة.", "No instruments are registered.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل جهاز", "Register an instrument")}>
          <ApiForm lang={lang} endpoint="/api/v1/instruments" submitLabel={T(lang, "حفظ الجهاز", "Save instrument")}
            fields={[
              { name: "asset_code", label: T(lang, "رمز الجهاز (فريد)", "Asset code (unique)"), type: "text", required: true, dir: "ltr" },
              { name: "model", label: T(lang, "الطراز", "Model"), type: "text" },
              { name: "serial_no", label: T(lang, "الرقم التسلسلي", "Serial number"), type: "text" },
              { name: "department_id", label: T(lang, "القسم", "Department"), type: "select", options: rowsOf(d).map((x) => ({ value: String(x.id), label: `${x.code} · ${x.name}` })) },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "تغيير حالة الجهاز يدوياً غير متاح بعد (GAP-2C3-INSTRUMENT-STATUS). الحالة تتحدد من سجل المعايرة.", "Changing an instrument's status by hand is not available yet (GAP-2C3-INSTRUMENT-STATUS). The status follows the calibration record.")}</p>
    </Frame>
  );
}
