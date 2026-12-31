// PG-STB-CHAMBERS (M09, 3C-5). Chambers and conditions. INSTRUMENT_OFFICER / QA_OFFICER manage chambers; QA_OFFICER / DEPT_MANAGER create conditions (0030 rules).
import { guard, hasRole, T } from "@/lib/w1/core";
import { Frame, Section, Table, ErrorState } from "@/lib/w1/ui";
import ApiForm from "@/components/w1/ApiForm";
import { apiGet } from "@/lib/w1/serverApi";
import { type StbChamber, type StbCondition, CHAMBER_STATUSES, STB_NOTE, stbLabel } from "@/lib/w1/stb";

export default async function Page() {
  const g = await guard("/stb/chambers");
  if (!g.ok) return <Frame g={g}>{null}</Frame>;
  const { lang, user } = g;
  const canChamber = hasRole(user, "INSTRUMENT_OFFICER", "QA_OFFICER");
  const canCondition = hasRole(user, "QA_OFFICER", "DEPT_MANAGER");
  const [ch, cond, sites] = await Promise.all([apiGet<StbChamber[]>("/api/v1/wf3/stability/chambers"), apiGet<StbCondition[]>("/api/v1/wf3/stability/conditions"), apiGet<{ id: string; code: string; name: string }[]>("/api/v1/wf3/stability/sites")]);
  return (
    <Frame g={g}>
      <Section title={T(lang, "الحاضنات", "Chambers")}>
        {!ch.ok ? <ErrorState text={T(lang, `تعذر تحميل الحاضنات. (${ch.code})`, `Could not load chambers. (${ch.code})`)} /> : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "الحرارة °C (±)", "Temp °C (±)"), T(lang, "الرطوبة % (±)", "RH % (±)"), T(lang, "الحالة", "Status"), canChamber ? T(lang, "تغيير الحالة", "Change status") : ""]}
            rows={ch.data.map((c) => [
              <code key="c" dir="ltr">{c.chamber_code}</code>, `${c.temp_target_c} (±${c.temp_tolerance_c})`, `${c.rh_target_pct} (±${c.rh_tolerance_pct})`, stbLabel(c.status),
              canChamber ? (
                <ApiForm key="s" lang={lang} endpoint={`/api/v1/wf3/stability/chambers/${c.id}/status`} submitLabel={T(lang, "تطبيق", "Apply")} refreshOnSuccess
                  fields={[{ name: "status", label: T(lang, "الحالة", "Status"), type: "select", required: true, options: CHAMBER_STATUSES.map((s) => ({ value: s, label: stbLabel(s) })) },
                           { name: "reason", label: T(lang, "السبب", "Reason"), type: "text", required: true }]} />
              ) : null,
            ])}
            empty={T(lang, "لا توجد حاضنات مسجلة.", "No chambers recorded.")} />
        )}
      </Section>
      {canChamber && sites.ok && (
        <Section title={T(lang, "حاضنة جديدة", "New chamber")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/stability/chambers" submitLabel={T(lang, "إنشاء", "Create")} refreshOnSuccess
            fields={[
              { name: "site_id", label: T(lang, "الموقع", "Site"), type: "select", required: true, options: sites.ok ? sites.data.map((x) => ({ value: x.id, label: `${x.code} · ${x.name}` })) : [] },
              { name: "chamber_code", label: T(lang, "رمز الحاضنة", "Chamber code"), type: "text", required: true, dir: "ltr" },
              { name: "name", label: T(lang, "الاسم", "Name"), type: "text" },
              { name: "temp_target_c", label: T(lang, "الحرارة المستهدفة °C", "Target temp °C"), type: "number", required: true, step: "any" },
              { name: "temp_tolerance_c", label: T(lang, "سماحية الحرارة", "Temp tolerance"), type: "number", required: true, step: "any", min: 0 },
              { name: "rh_target_pct", label: T(lang, "الرطوبة المستهدفة %", "Target RH %"), type: "number", required: true, step: "any" },
              { name: "rh_tolerance_pct", label: T(lang, "سماحية الرطوبة", "RH tolerance"), type: "number", required: true, step: "any", min: 0 },
            ]} />
        </Section>
      )}
      <Section title={T(lang, "شروط التخزين", "Storage conditions")}>
        {!cond.ok ? <ErrorState text={T(lang, `تعذر تحميل الشروط. (${cond.code})`, `Could not load conditions. (${cond.code})`)} /> : (
          <Table
            head={[T(lang, "الرمز", "Code"), T(lang, "الوصف", "Label"), T(lang, "المنطقة", "ICH zone"), T(lang, "الحرارة °C", "Temp °C"), T(lang, "الرطوبة %", "RH %"), T(lang, "الحاضنة", "Chamber")]}
            rows={cond.data.map((k) => [<code key="k" dir="ltr">{k.code}</code>, k.label_en ?? "—", k.ich_zone ?? "—", String(k.temp_c ?? "—"), String(k.rh_pct ?? "—"), k.chamber_code ?? "—"])}
            empty={T(lang, "لا توجد شروط بعد.", "No conditions yet.")} />
        )}
      </Section>
      {canCondition && ch.ok && (
        <Section title={T(lang, "شرط تخزين جديد", "New condition")}>
          <ApiForm lang={lang} endpoint="/api/v1/wf3/stability/conditions" submitLabel={T(lang, "إنشاء", "Create")} refreshOnSuccess
            fields={[
              { name: "code", label: T(lang, "الرمز", "Code"), type: "text", required: true, dir: "ltr" },
              { name: "label_en", label: T(lang, "الوصف (إنجليزي)", "Label (English)"), type: "text" },
              { name: "ich_zone", label: T(lang, "منطقة ICH", "ICH zone"), type: "text", dir: "ltr" },
              { name: "temp_c", label: T(lang, "الحرارة °C", "Temp °C"), type: "number", step: "any" },
              { name: "rh_pct", label: T(lang, "الرطوبة %", "RH %"), type: "number", step: "any" },
              { name: "chamber_id", label: T(lang, "الحاضنة", "Chamber"), type: "select", options: ch.data.map((c) => ({ value: c.id, label: c.chamber_code })) },
            ]} />
        </Section>
      )}
      <p role="note">{lang === "ar" ? STB_NOTE.ar : STB_NOTE.en}</p>
    </Frame>
  );
}
