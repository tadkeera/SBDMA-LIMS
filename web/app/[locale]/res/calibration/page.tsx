import { guard, T } from "@/lib/w1/core";
import { Frame, Table, ErrorState, Section } from "@/lib/w1/ui";
import CalibrationForm from "@/components/w1/CalibrationForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-RES-CALIBRATION (M07). INSTRUMENT_OFFICER records calibrations and uploads the certificate (AT-04: an expired or failed calibration blocks the instrument).
// A passing calibration needs the certificate document. The QA review step is not built (GAP-2C3-CAL-REVIEW).
export default async function CalibrationPage() {
  const g = await guard("/res/calibration");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = !!user?.roles.includes("INSTRUMENT_OFFICER");
  const [i, c] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/instruments"), apiGet<Record<string, unknown>[]>("/api/v1/calibrations")]);
  const instById = new Map(rowsOf(i).map((x) => [String(x.id), String(x.asset_code)]));
  return (
    <Frame g={g}>
      {!c.ok ? <ErrorState text={T(lang, `تعذر تحميل المعايرات (${c.code}).`, `Could not load calibrations (${c.code}).`)} /> : (
        <Table head={[T(lang, "الجهاز", "Instrument"), T(lang, "المعايرة", "Performed"), T(lang, "الاستحقاق", "Due"), T(lang, "النتيجة", "Outcome")]}
          rows={rowsOf(c).map((x) => [instById.get(String(x.instrument_id)) ?? "—", fmtDate(String(x.performed_at), lang), fmtDate(String(x.due_at), lang), String(x.outcome)])}
          empty={T(lang, "لا توجد معايرات مسجلة.", "No calibrations are recorded.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "تسجيل معايرة ورفع الشهادة", "Record a calibration and upload the certificate")}>
          <CalibrationForm lang={lang} instruments={rowsOf(i).map((x) => ({ id: String(x.id), asset_code: String(x.asset_code) }))} />
        </Section>
      )}
      {!canWrite && <p className="small muted">{T(lang, "تسجيل المعايرة لمسؤول الأجهزة فقط. هذه الشاشة للعرض لدورك.", "Recording calibrations is for the instrument officer only. Read-only for your role.")}</p>}
    </Frame>
  );
}
