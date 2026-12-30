import { guard, T } from "@/lib/w1/core";
import { Frame, Table, Badge, ErrorState, Section, Empty } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet, rowsOf } from "@/lib/w1/serverApi";
import { fmtDate } from "@/lib/w1/format";

// PG-TRN-INST-AUTH (M13). Grant: POST /api/v1/instrument-authorizations (TRAINING_COORDINATOR or INSTRUMENT_OFFICER).
// The grant is a single step for now (GAP-W2-INST-AUTH-4EYES, owner decision 3 of Station 2A): the second-person approval for instruments is not built.
export default async function InstAuthPage() {
  const g = await guard("/trn/inst-auth");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canWrite = !!user?.roles.some((r) => ["TRAINING_COORDINATOR", "INSTRUMENT_OFFICER"].includes(r));
  const [a, i] = await Promise.all([apiGet<Record<string, unknown>[]>("/api/v1/instrument-authorizations"), apiGet<Record<string, unknown>[]>("/api/v1/instruments")]);
  const asset = new Map(rowsOf(i).map((x) => [String(x.id), String(x.asset_code)]));
  return (
    <Frame g={g}>
      {!a.ok ? <ErrorState text={T(lang, `تعذر تحميل التخويلات (${a.code}).`, `Could not load authorizations (${a.code}).`)} /> : (
        <Table head={[T(lang, "المحلل", "Analyst"), T(lang, "الجهاز", "Instrument"), T(lang, "من", "From"), T(lang, "إلى", "To"), T(lang, "الحالة", "Status")]}
          rows={rowsOf(a).map((x) => [String(x.user_id).slice(0, 8), asset.get(String(x.instrument_id)) ?? "—", fmtDate(String(x.valid_from), lang), fmtDate(x.valid_to as string | null, lang),
            <Badge key="s" tone={x.status === "Active" ? "ok" : "warn"}>{String(x.status)}</Badge>])}
          empty={T(lang, "لا توجد تخويلات أجهزة.", "No instrument authorizations.")} />
      )}
      {canWrite && (
        <Section title={T(lang, "منح تخويل جهاز", "Grant an instrument authorization")}>
          <ApiForm lang={lang} endpoint="/api/v1/instrument-authorizations" submitLabel={T(lang, "منح التخويل", "Grant")}
            fields={[
              { name: "user_id", label: T(lang, "معرّف المحلل (UUID)", "Analyst user ID (UUID)"), type: "text", required: true, dir: "ltr", hint: T(lang, "قائمة المستخدمين غير متاحة بعد (GAP-2C3-USER-PICKER)", "User list not available yet (GAP-2C3-USER-PICKER)") },
              { name: "instrument_id", label: T(lang, "الجهاز", "Instrument"), type: "select", required: true, options: rowsOf(i).map((x) => ({ value: String(x.id), label: String(x.asset_code) })) },
              { name: "valid_from", label: T(lang, "صالح من", "Valid from"), type: "date", required: true },
              { name: "valid_to", label: T(lang, "صالح حتى (اختياري)", "Valid to (optional)"), type: "date" },
            ]} />
        </Section>
      )}
      <p className="small muted">{T(lang, "منح تخويل الجهاز يتم بخطوة واحدة حالياً؛ الاعتماد من شخص ثانٍ للأجهزة غير مبني بعد (GAP-W2-INST-AUTH-4EYES).", "Instrument authorization is one step for now; the second-person approval for instruments is not built yet (GAP-W2-INST-AUTH-4EYES).")}</p>
    </Frame>
  );
}
