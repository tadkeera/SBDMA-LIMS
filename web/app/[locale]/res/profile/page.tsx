import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";
const tone = (s: unknown) => (s === "Calibration_Expired" || s === "Blocked" || s === "Out_of_Service" ? "bad" : s === "Ready" || s === "Active" ? "ok" : "warn") as "ok" | "warn" | "bad";

// PG-RES-PROFILE (M07). Read-only card: data, calibration history and authorizations. Editing the profile needs a route that does not exist yet (GAP-2C3-INSTRUMENT-EDIT).
export default async function ProfilePage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const g = await guard("/res/profile");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang } = g;
  const sp = await searchParams;
  if (!sp.id) return <Frame g={g}><Empty text={T(lang, "اختر جهازاً من السجل.", "Choose an instrument from the register.")} /></Frame>;
  const [i, c, a] = await Promise.all([
    apiGet<Record<string, unknown>[]>("/api/v1/instruments"),
    apiGet<Record<string, unknown>[]>(`/api/v1/calibrations?instrument_id=${encodeURIComponent(sp.id)}`),
    apiGet<Record<string, unknown>[]>("/api/v1/instrument-authorizations"),
  ]);
  if (!i.ok) return <Frame g={g}><ErrorState text={T(lang, `تعذر تحميل الجهاز (${i.code}).`, `Could not load the instrument (${i.code}).`)} /></Frame>;
  const inst = rowsOf(i).find((x) => x.id === sp.id);
  if (!inst) return <Frame g={g}><Empty text={T(lang, "الجهاز غير موجود أو غير مرئي لدورك.", "The instrument does not exist or is not visible to your role.")} /></Frame>;
  return (
    <Frame g={g}>
      <Section title={T(lang, "بيانات الجهاز", "Instrument data")}>
        <p><code dir="ltr">{String(inst.asset_code)}</code> · {String(inst.model ?? "—")} · {T(lang, "الرقم التسلسلي", "Serial")}: {String(inst.serial_no ?? "—")} · <Badge tone={tone(inst.status)}>{String(inst.status)}</Badge></p>
      </Section>
      <Section title={T(lang, "سجل المعايرة", "Calibration history")}>
        {!c.ok ? <ErrorState text={T(lang, `تعذر تحميل المعايرات (${c.code}).`, `Could not load calibrations (${c.code}).`)} /> : (
          <Table head={[T(lang, "المعايرة", "Performed"), T(lang, "الاستحقاق", "Due"), T(lang, "النتيجة", "Outcome")]}
            rows={rowsOf(c).map((x) => [fmtDate(String(x.performed_at), lang), fmtDate(String(x.due_at), lang), <Badge key="o" tone={x.outcome === "PASS" ? "ok" : "bad"}>{String(x.outcome)}</Badge>])}
            empty={T(lang, "لا توجد معايرات مسجلة لهذا الجهاز.", "No calibrations are recorded for this instrument.")} />
        )}
      </Section>
      <Section title={T(lang, "التخويلات على الجهاز", "Instrument authorizations")}>
        {!a.ok ? <ErrorState text={T(lang, `تعذر تحميل التخويلات (${a.code}).`, `Could not load authorizations (${a.code}).`)} /> : (
          <Table head={[T(lang, "المحلل", "Analyst"), T(lang, "من", "From"), T(lang, "إلى", "To"), T(lang, "الحالة", "Status")]}
            rows={rowsOf(a).filter((x) => x.instrument_id === sp.id).map((x) => [String(x.user_id).slice(0, 8), fmtDate(String(x.valid_from), lang), fmtDate(x.valid_to as string | null, lang), String(x.status)])}
            empty={T(lang, "لا توجد تخويلات على هذا الجهاز.", "No authorizations on this instrument.")} />
        )}
      </Section>
      <p className="small muted">{T(lang, "تعديل بيانات الجهاز غير متاح بعد (GAP-2C3-INSTRUMENT-EDIT).", "Editing instrument data is not available yet (GAP-2C3-INSTRUMENT-EDIT).")}</p>
    </Frame>
  );
}
